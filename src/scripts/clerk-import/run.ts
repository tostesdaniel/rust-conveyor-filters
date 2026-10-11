// Usage: bun run auth:import-clerk [--dry-run] [--from-file clerk-users.json]
import { readFile } from "node:fs/promises";
import { parseArgs } from "node:util";
import { createAuth } from "@/auth/create-auth";
import { createConsoleSender } from "@/auth/email/sender";
import { db } from "@/db/client";
import { drizzleAdapter } from "better-auth/adapters/drizzle";

import { account, session, user, verification } from "@/db/schema";

import {
  clerkInstanceOf,
  countClerkUsers,
  fetchClerkUserPages,
  type ClerkSourceOptions,
  type ClerkUserPage,
} from "./clerk-source";
import { planUserImport, type ClerkUserRecord } from "./plan";
import { addToTotals, emptyTotals, formatTable, formatTotals } from "./totals";
import { addWriteResult, emptyWriteResult, writeImport } from "./write";

const PAGE_SIZE = 500;

const { values: args } = parseArgs({
  options: {
    "dry-run": { type: "boolean", default: false },
    "from-file": { type: "string" },
  },
});
const dryRun = args["dry-run"];

async function main() {
  const { source, label, expected } = await openSource(args["from-file"]);
  console.log(`Source: ${label}`);
  console.log(`Mode: ${dryRun ? "dry run, nothing is written" : "import"}`);
  if (expected !== null) console.log(`Clerk reports ${expected} users`);

  const auth = createAuth({
    database: drizzleAdapter(db, {
      provider: "pg",
      schema: { user, session, account, verification },
    }),
    fetch,
    baseURL: process.env.BETTER_AUTH_URL ?? "http://localhost:3000",
    secret:
      process.env.BETTER_AUTH_SECRET ??
      "unused-by-the-import-which-signs-nothing",
    steamApiKey: "",
    emailSender: createConsoleSender(),
  });
  const { adapter } = await auth.$context;

  const totals = emptyTotals();
  const written = emptyWriteResult();
  let page = 0;
  for await (const { offset, records } of source) {
    page++;
    const plans = records.map(planUserImport);
    const result = await writeImport(adapter, plans, { dryRun });
    plans.forEach((plan) => addToTotals(totals, plan));
    addWriteResult(written, result);
    console.log(
      `Page ${page} (from ${offset}): ${records.length} users, ` +
        `${result.createdUsers} new, ${result.skippedUsers} skipped, ` +
        `${result.conflicts.length} conflicts; accounts ` +
        `${result.createdAccounts} new, ${result.skippedAccounts} skipped`,
    );
  }

  const verb = dryRun ? "Would create" : "Created";
  console.log(`\nClerk users read (${label})\n${formatTotals(totals)}\n`);
  console.log(
    formatTable([
      [`${verb} users`, written.createdUsers.toLocaleString("en-US")],
      ["Skipped existing users", written.skippedUsers.toLocaleString("en-US")],
      ["Conflicts", written.conflicts.length.toLocaleString("en-US")],
      [`${verb} accounts`, written.createdAccounts.toLocaleString("en-US")],
      [
        "Skipped existing accounts",
        written.skippedAccounts.toLocaleString("en-US"),
      ],
    ]),
  );
  for (const conflict of written.conflicts) {
    console.log(`  ${conflict.userId}: ${conflict.reason}`);
  }
  if (expected !== null && expected !== totals.users) {
    console.warn(
      `\nClerk reported ${expected} users but ${totals.users} were read.`,
    );
  }
}

async function openSource(fromFile: string | undefined): Promise<{
  source: AsyncIterable<ClerkUserPage>;
  label: string;
  expected: number | null;
}> {
  if (fromFile) {
    const records = JSON.parse(
      await readFile(fromFile, "utf8"),
    ) as ClerkUserRecord[];
    return {
      source: pagesOf(records),
      label: `file ${fromFile}`,
      expected: null,
    };
  }

  const secretKey = process.env.CLERK_SECRET_KEY;
  if (!secretKey) throw new Error("CLERK_SECRET_KEY is not set");
  const options: ClerkSourceOptions = {
    secretKey,
    fetch,
    pageSize: PAGE_SIZE,
    timeoutMs: 30_000,
    maxAttempts: 6,
    sleep: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
  };
  return {
    source: fetchClerkUserPages(options),
    label: `Clerk ${clerkInstanceOf(secretKey)} instance`,
    expected: await countClerkUsers(options),
  };
}

async function* pagesOf(records: ClerkUserRecord[]) {
  for (let offset = 0; offset < records.length; offset += PAGE_SIZE) {
    yield { offset, records: records.slice(offset, offset + PAGE_SIZE) };
  }
}

main()
  .then(() => db.$client.end())
  .catch(async (error) => {
    console.error(error instanceof Error ? error.message : error);
    await db.$client.end();
    process.exit(1);
  });
