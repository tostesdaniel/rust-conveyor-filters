import { randomUUID } from "node:crypto";
import { dbTest, hasTestDatabase, type TestDb } from "@/db/testing";
import { createCallerFactory } from "@/server/api/trpc";
import { describe, expect, vi } from "vitest";

import { filters, subscriptions } from "@/db/schema";

import { accountRouter } from "./account";

vi.mock("server-only", () => ({}));
vi.mock("@/server/users", () => ({ getCurrentSession: async () => null }));

const createCaller = createCallerFactory(accountRouter);

function callerFor(db: TestDb, userId: string | null) {
  return createCaller({
    db,
    session: userId ? { userId, needsSteam: false } : null,
    userId,
    headers: new Headers(),
    host: { kind: "public" },
  });
}

async function insertFilter(db: TestDb, authorId: string, isPublic: boolean) {
  await db.insert(filters).values({
    name: "Smelting",
    authorId,
    imagePath: "/filter.png",
    isPublic,
  });
}

describe.skipIf(!hasTestDatabase)("Delete account summary", () => {
  dbTest("counts the player's filters and public filters", async ({ db }) => {
    const userId = `user_${randomUUID()}`;
    await insertFilter(db, userId, true);
    await insertFilter(db, userId, false);
    await insertFilter(db, userId, false);
    await insertFilter(db, `user_${randomUUID()}`, true);

    const summary = await callerFor(db, userId).deletionSummary();

    expect(summary).toEqual({
      filters: 3,
      publicFilters: 1,
      subscriptionActive: false,
    });
  });

  dbTest("says when a subscription blocks deletion", async ({ db }) => {
    const userId = `user_${randomUUID()}`;
    await db.insert(subscriptions).values({
      paynowSubscriptionId: `sub_${randomUUID()}`,
      userId,
      paynowCustomerId: `cus_${randomUUID()}`,
      productId: "supporter",
      interval: "yearly",
      status: "active",
    });

    const summary = await callerFor(db, userId).deletionSummary();

    expect(summary).toEqual({
      filters: 0,
      publicFilters: 0,
      subscriptionActive: true,
    });
  });

  dbTest("needs a signed-in player", async ({ db }) => {
    await expect(callerFor(db, null).deletionSummary()).rejects.toMatchObject({
      code: "UNAUTHORIZED",
    });
  });
});
