import { randomUUID } from "node:crypto";
import { dbTest, hasTestDatabase, type TestDb } from "@/db/testing";
import { eq } from "drizzle-orm";
import { describe, expect } from "vitest";

import { syncServerBooster } from "@/services/server-boosters";

import { account, user } from "@/db/schema";

import { databaseBoosterUserSource } from "./boosters";

async function insertUser(
  db: TestDb,
  { discordId, isServerBooster = false }: { discordId?: string; isServerBooster?: boolean },
) {
  const id = `user_${randomUUID()}`;
  await db.insert(user).values({
    id,
    name: "Rust Player",
    email: `${id}@example.com`,
    isServerBooster,
  });
  if (discordId) {
    await db.insert(account).values({
      id: randomUUID(),
      userId: id,
      providerId: "discord",
      accountId: discordId,
    });
  }
  return id;
}

async function boosterFlagOf(db: TestDb, id: string) {
  const [row] = await db
    .select({ isServerBooster: user.isServerBooster })
    .from(user)
    .where(eq(user.id, id));
  return row?.isServerBooster;
}

describe.skipIf(!hasTestDatabase)("database booster user source", () => {
  dbTest(
    "lists users with a linked Discord account and flagged boosters without one",
    async ({ db }) => {
      const linkedBoosting = await insertUser(db, {
        discordId: `d-${randomUUID()}`,
        isServerBooster: true,
      });
      const linkedNotBoosting = await insertUser(db, {
        discordId: `d-${randomUUID()}`,
      });
      const flaggedUnlinked = await insertUser(db, { isServerBooster: true });
      const neither = await insertUser(db, {});
      const ids = [linkedBoosting, linkedNotBoosting, flaggedUnlinked, neither];

      const candidates = (
        await databaseBoosterUserSource(db).listCandidates()
      ).filter((candidate) => ids.includes(candidate.clerkUserId));

      expect(candidates).toHaveLength(3);
      expect(candidates).toEqual(
        expect.arrayContaining([
          {
            clerkUserId: linkedBoosting,
            discordUserId: expect.any(String),
            isBooster: true,
          },
          {
            clerkUserId: linkedNotBoosting,
            discordUserId: expect.any(String),
            isBooster: false,
          },
          { clerkUserId: flaggedUnlinked, discordUserId: null, isBooster: true },
        ]),
      );
    },
  );

  dbTest("sets the Server booster flag", async ({ db }) => {
    const id = await insertUser(db, {});

    const users = databaseBoosterUserSource(db);

    await users.setServerBooster(id, true);
    expect(await boosterFlagOf(db, id)).toBe(true);
    await users.setServerBooster(id, false);
    expect(await boosterFlagOf(db, id)).toBe(false);
  });

  dbTest(
    "a boost seen by the gateway bot grants and revokes the flag of the linked user",
    async ({ db }) => {
      const discordId = `d-${randomUUID()}`;
      const id = await insertUser(db, { discordId });
      const users = databaseBoosterUserSource(db);

      await syncServerBooster(users, discordId, true);
      expect(await boosterFlagOf(db, id)).toBe(true);
      await syncServerBooster(users, discordId, false);
      expect(await boosterFlagOf(db, id)).toBe(false);
    },
  );
});
