import { createTestAuth } from "@/auth/testing";
import { describe, expect, it } from "vitest";

import { clerkDiscordUser, clerkGoogleUser, clerkUser } from "./fixtures";
import { planUserImport } from "./plan";
import { writeImport } from "./write";

async function setup() {
  const testAuth = createTestAuth();
  const { adapter } = await testAuth.auth.$context;
  return { ...testAuth, adapter };
}

const plans = () =>
  [
    clerkDiscordUser({ id: "user_d", username: "discord-user" }),
    clerkGoogleUser({
      id: "user_g",
      username: "google-user",
      email_addresses: [
        {
          id: "idn_primary",
          email_address: "google@example.com",
          verification: { status: "verified" },
        },
      ],
    }),
  ].map(planUserImport);

describe("writeImport", () => {
  it("keeps the Clerk ID and writes one account per linked account", async () => {
    const { adapter, db } = await setup();

    const result = await writeImport(adapter, plans());

    expect(result).toMatchObject({ createdUsers: 2, createdAccounts: 2 });
    expect(db.user.map((u) => [u.id, u.username, u.name])).toEqual([
      ["user_d", "discord-user", "discordplayer"],
      ["user_g", "google-user", "google-user"],
    ]);
    expect(db.account.map((a) => [a.userId, a.providerId])).toEqual([
      ["user_d", "discord"],
      ["user_g", "google"],
    ]);
    expect(db.account.every((a) => !a.password && !a.accessToken)).toBe(true);
  });

  it("creates nothing on a second run and counts what it skipped", async () => {
    const { adapter, db } = await setup();
    await writeImport(adapter, plans());

    const second = await writeImport(adapter, plans());

    expect(second).toEqual({
      createdUsers: 0,
      skippedUsers: 2,
      createdAccounts: 0,
      skippedAccounts: 2,
      conflicts: [],
    });
    expect(db.user).toHaveLength(2);
    expect(db.account).toHaveLength(2);
  });

  it("counts without writing on a dry run", async () => {
    const { adapter, db } = await setup();

    const result = await writeImport(adapter, plans(), { dryRun: true });

    expect(result).toMatchObject({ createdUsers: 2, createdAccounts: 2 });
    expect(db.user).toHaveLength(0);
    expect(db.account).toHaveLength(0);
  });

  it("leaves out a user whose Username another user already has", async () => {
    const { adapter, db } = await setup();
    await writeImport(adapter, [
      planUserImport(clerkUser({ id: "user_new_steam", username: "taken" })),
    ]);

    const result = await writeImport(adapter, [
      planUserImport(
        clerkUser({
          id: "user_late",
          username: "taken",
          email_addresses: [
            {
              id: "idn_primary",
              email_address: "late@example.com",
              verification: { status: "verified" },
            },
          ],
        }),
      ),
    ]);

    expect(result.createdUsers).toBe(0);
    expect(result.conflicts).toEqual([
      { userId: "user_late", reason: "Username taken belongs to another user" },
    ]);
    expect(db.user.map((u) => u.id)).toEqual(["user_new_steam"]);
  });
});
