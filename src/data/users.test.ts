import { randomUUID } from "node:crypto";
import { dbTest, hasTestDatabase, type TestDb } from "@/db/testing";
import { describe, expect, vi } from "vitest";

import { account, user } from "@/db/schema";

import { findUserByUsername, findUsersByIds } from "./users";

const current = vi.hoisted(() => ({ db: null as unknown }));

vi.mock("server-only", () => ({}));
vi.mock("@/db", () => ({
  get db() {
    return current.db;
  },
}));

async function insertUser(db: TestDb, providers: string[] = []) {
  const id = `user_${randomUUID()}`;
  await db.insert(user).values({
    id,
    name: "Rust Player",
    email: `${id}@example.com`,
    username: id.toLowerCase().replaceAll("_", "-"),
  });
  for (const providerId of providers) {
    await db.insert(account).values({
      id: randomUUID(),
      userId: id,
      providerId,
      accountId: `${providerId}-${randomUUID()}`,
    });
  }
  return id;
}

describe.skipIf(!hasTestDatabase)("user records", () => {
  dbTest("say whether a Discord account is linked", async ({ db }) => {
    current.db = db;
    const withDiscord = await insertUser(db, ["google", "discord"]);
    const withoutDiscord = await insertUser(db, ["google"]);

    const records = await findUsersByIds([withDiscord, withoutDiscord]);
    const hasDiscord = new Map(records.map((r) => [r.id, r.hasDiscord]));

    expect(hasDiscord.get(withDiscord)).toBe(true);
    expect(hasDiscord.get(withoutDiscord)).toBe(false);
    expect(
      (await findUserByUsername(withDiscord.toLowerCase().replaceAll("_", "-")))
        ?.hasDiscord,
    ).toBe(true);
  });
});
