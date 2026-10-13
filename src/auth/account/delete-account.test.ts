import { randomInt, randomUUID } from "node:crypto";
import { createBrowser, createTestAuth } from "@/auth/testing";
import { dbTest, hasTestDatabase, type TestDb } from "@/db/testing";
import { deleteOwnedData } from "@/server/users/account-deletion";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { eq } from "drizzle-orm";
import { describe, expect, it, vi } from "vitest";

import {
  account,
  filters,
  session,
  subscriptions,
  user,
  verification,
} from "@/db/schema";

const DAY_MS = 24 * 60 * 60 * 1000;

function setUp(db: TestDb) {
  const onUserCountChange = vi.fn(async () => {});
  const t = createTestAuth({
    database: drizzleAdapter(db, {
      provider: "pg",
      schema: { user, session, account, verification },
    }),
    deleteOwnedData: (userId) => deleteOwnedData(db, userId),
    onUserCountChange,
  });
  return { t, onUserCountChange };
}

async function signedInPlayer(db: TestDb) {
  const { t, onUserCountChange } = setUp(db);
  const browser = createBrowser(t.auth);
  const steamId = `7656119${randomInt(1e9, 1e10)}`;
  await t.signInWithSteam(browser, steamId, "/", {
    username: `player-${randomUUID().slice(0, 8)}`,
  });
  const userId = (await browser.session())!.user.id;
  await db.insert(filters).values({
    name: "Smelting",
    authorId: userId,
    imagePath: "/filter.png",
    isPublic: true,
  });
  return { t, browser, userId, onUserCountChange };
}

async function rowsFor(db: TestDb, userId: string) {
  return {
    users: (await db.select().from(user).where(eq(user.id, userId))).length,
    sessions: (
      await db.select().from(session).where(eq(session.userId, userId))
    ).length,
    accounts: (
      await db.select().from(account).where(eq(account.userId, userId))
    ).length,
    filters: (
      await db.select().from(filters).where(eq(filters.authorId, userId))
    ).length,
  };
}

const STILL_THERE = { users: 1, sessions: 1, accounts: 1, filters: 1 };

describe.skipIf(!hasTestDatabase)("Delete account", () => {
  dbTest(
    "removes the player, their sessions, linked accounts and filters, and signs them out",
    async ({ db }) => {
      const { browser, userId, onUserCountChange } = await signedInPlayer(db);

      const response = await browser.post("/delete-user", {});

      expect(response.status).toBe(200);
      expect(await rowsFor(db, userId)).toEqual({
        users: 0,
        sessions: 0,
        accounts: 0,
        filters: 0,
      });
      expect(await browser.session()).toBeNull();
      expect(onUserCountChange).toHaveBeenCalledTimes(2);
    },
  );

  dbTest(
    "is refused with a message to cancel first while a subscription is active",
    async ({ db }) => {
      const { browser, userId } = await signedInPlayer(db);
      await db.insert(subscriptions).values({
        paynowSubscriptionId: `sub_${randomUUID()}`,
        userId,
        paynowCustomerId: `cus_${randomUUID()}`,
        productId: "supporter",
        interval: "monthly",
        status: "active",
      });

      const response = await browser.post("/delete-user", {});

      expect(response.status).toBe(400);
      expect(await response.json()).toMatchObject({
        code: "SUBSCRIPTION_ACTIVE",
      });
      expect(await rowsFor(db, userId)).toEqual(STILL_THERE);
    },
  );

  dbTest(
    "asks for a fresh sign-in when the session is more than a day old",
    async ({ db }) => {
      const { browser, userId } = await signedInPlayer(db);
      await db
        .update(session)
        .set({ createdAt: new Date(Date.now() - DAY_MS - 60_000) })
        .where(eq(session.userId, userId));

      const response = await browser.post("/delete-user", {});

      expect(response.status).toBe(400);
      expect(await response.json()).toMatchObject({ code: "SESSION_EXPIRED" });
      expect(await rowsFor(db, userId)).toEqual(STILL_THERE);
    },
  );
});

describe("Delete account", () => {
  it("is off when the auth instance has no way to remove the player's data", async () => {
    const t = createTestAuth();
    const browser = createBrowser(t.auth);
    await t.signInWithSteam(browser, "76561198000000001");

    const response = await browser.post("/delete-user", {});

    expect(response.status).toBe(404);
    expect(t.db.user).toHaveLength(1);
  });
});
