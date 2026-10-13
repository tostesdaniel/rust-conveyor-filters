import { randomUUID } from "node:crypto";
import { dbTest, hasTestDatabase, type TestDb } from "@/db/testing";
import { count, eq, inArray } from "drizzle-orm";
import { describe, expect } from "vitest";

import {
  bookmarks,
  donations,
  feedback,
  filterEvents,
  filterItems,
  filters,
  filterTagAssignments,
  filterTagProposals,
  filterTags,
  paynowCustomers,
  sharedFilters,
  shareTokens,
  subCategories,
  subscriptions,
  userCategories,
  userPreferences,
} from "@/db/schema";

import { deleteOwnedData } from "./account-deletion";

const DAY_MS = 24 * 60 * 60 * 1000;

async function seedPlayer(db: TestDb) {
  const userId = `user_${randomUUID()}`;
  const [category] = await db
    .insert(userCategories)
    .values({ name: "Base", userId })
    .returning();
  const [subCategory] = await db
    .insert(subCategories)
    .values({ name: "Furnaces", userId, parentId: category!.id })
    .returning();
  const [filter] = await db
    .insert(filters)
    .values({
      name: "Smelting",
      authorId: userId,
      imagePath: "/filter.png",
      isPublic: true,
      categoryId: category!.id,
      subCategoryId: subCategory!.id,
    })
    .returning();
  const filterId = filter!.id;
  await db.insert(filterItems).values({ filterId, max: 10 });
  await db.insert(filterEvents).values({ filterId, eventType: "view" });
  const [tag] = await db
    .insert(filterTags)
    .values({ slug: `tag-${randomUUID()}`, label: "Smelting" })
    .returning();
  await db
    .insert(filterTagAssignments)
    .values({ filterId, tagId: tag!.id, rank: 1, modelVersion: "test" });
  await db
    .insert(filterTagProposals)
    .values({ slug: "ore", label: "Ore", exampleFilterId: filterId });
  await db.insert(bookmarks).values({ authorId: userId, filterId });
  await db.insert(userPreferences).values({ userId });
  const [token] = await db
    .insert(shareTokens)
    .values({ userId, token: randomUUID().slice(0, 21) })
    .returning();
  await db
    .insert(sharedFilters)
    .values({ filterId, shareTokenId: token!.id, senderId: userId });
  await db.insert(feedback).values({
    authorId: userId,
    feedbackType: "general",
    feedback: "Nice",
    rating: "5",
  });
  await db
    .insert(paynowCustomers)
    .values({ userId, paynowCustomerId: `cus_${randomUUID()}` });
  const [donation] = await db
    .insert(donations)
    .values({
      userId,
      email: `${userId}@example.com`,
      platform: "kofi",
      amount: "5.00",
      currency: "USD",
      type: "Donation",
      transactionId: `tx_${randomUUID()}`,
    })
    .returning();
  return { userId, filterId, donationId: donation!.id };
}

async function ownedRows(db: TestDb, userId: string) {
  const owned = await db
    .select({ id: filters.id })
    .from(filters)
    .where(eq(filters.authorId, userId));
  const filterIds = owned.map((row) => row.id);
  const byFilter = filterIds.length ? filterIds : [-1];
  const tally = async (query: Promise<{ value: number }[]>) =>
    (await query)[0]!.value;
  return {
    filters: filterIds.length,
    filterItems: await tally(
      db
        .select({ value: count() })
        .from(filterItems)
        .where(inArray(filterItems.filterId, byFilter)),
    ),
    filterEvents: await tally(
      db
        .select({ value: count() })
        .from(filterEvents)
        .where(inArray(filterEvents.filterId, byFilter)),
    ),
    tagAssignments: await tally(
      db
        .select({ value: count() })
        .from(filterTagAssignments)
        .where(inArray(filterTagAssignments.filterId, byFilter)),
    ),
    tagProposals: await tally(
      db
        .select({ value: count() })
        .from(filterTagProposals)
        .where(inArray(filterTagProposals.exampleFilterId, byFilter)),
    ),
    categories: await tally(
      db
        .select({ value: count() })
        .from(userCategories)
        .where(eq(userCategories.userId, userId)),
    ),
    subCategories: await tally(
      db
        .select({ value: count() })
        .from(subCategories)
        .where(eq(subCategories.userId, userId)),
    ),
    bookmarks: await tally(
      db
        .select({ value: count() })
        .from(bookmarks)
        .where(eq(bookmarks.authorId, userId)),
    ),
    preferences: await tally(
      db
        .select({ value: count() })
        .from(userPreferences)
        .where(eq(userPreferences.userId, userId)),
    ),
    shareTokens: await tally(
      db
        .select({ value: count() })
        .from(shareTokens)
        .where(eq(shareTokens.userId, userId)),
    ),
    sharedFilters: await tally(
      db
        .select({ value: count() })
        .from(sharedFilters)
        .where(eq(sharedFilters.senderId, userId)),
    ),
    feedback: await tally(
      db
        .select({ value: count() })
        .from(feedback)
        .where(eq(feedback.authorId, userId)),
    ),
    paynowCustomers: await tally(
      db
        .select({ value: count() })
        .from(paynowCustomers)
        .where(eq(paynowCustomers.userId, userId)),
    ),
  };
}

const ONE_OF_EACH = {
  filters: 1,
  filterItems: 1,
  filterEvents: 1,
  tagAssignments: 1,
  tagProposals: 1,
  categories: 1,
  subCategories: 1,
  bookmarks: 1,
  preferences: 1,
  shareTokens: 1,
  sharedFilters: 1,
  feedback: 1,
  paynowCustomers: 1,
};

const NONE = Object.fromEntries(
  Object.keys(ONE_OF_EACH).map((key) => [key, 0]),
);

async function insertSubscription(
  db: TestDb,
  userId: string,
  values: Partial<typeof subscriptions.$inferInsert>,
) {
  await db.insert(subscriptions).values({
    paynowSubscriptionId: `sub_${randomUUID()}`,
    userId,
    paynowCustomerId: `cus_${randomUUID()}`,
    productId: "supporter",
    interval: "monthly",
    status: "active",
    ...values,
  });
}

describe.skipIf(!hasTestDatabase)("deleting a player's own data", () => {
  dbTest(
    "empties every table the player owns and leaves another player's rows",
    async ({ db }) => {
      const player = await seedPlayer(db);
      const other = await seedPlayer(db);
      expect(await ownedRows(db, player.userId)).toEqual(ONE_OF_EACH);

      const result = await deleteOwnedData(db, player.userId);

      expect(result).toEqual({ ok: true });
      expect(await ownedRows(db, player.userId)).toEqual(NONE);
      expect(await ownedRows(db, other.userId)).toEqual(ONE_OF_EACH);
    },
  );

  dbTest("keeps donation rows with no player on them", async ({ db }) => {
    const player = await seedPlayer(db);

    await deleteOwnedData(db, player.userId);

    const [donation] = await db
      .select()
      .from(donations)
      .where(eq(donations.id, player.donationId));
    expect(donation).toMatchObject({
      userId: null,
      email: `${player.userId}@example.com`,
      amount: "5.00",
    });
  });

  dbTest(
    "refuses while a subscription is active and removes nothing",
    async ({ db }) => {
      const player = await seedPlayer(db);
      await insertSubscription(db, player.userId, { status: "active" });

      const result = await deleteOwnedData(db, player.userId);

      expect(result).toEqual({ ok: false, reason: "subscription_active" });
      expect(await ownedRows(db, player.userId)).toEqual(ONE_OF_EACH);
    },
  );

  dbTest(
    "refuses while a canceled subscription is still inside its paid period",
    async ({ db }) => {
      const player = await seedPlayer(db);
      await insertSubscription(db, player.userId, {
        status: "canceled",
        currentPeriodEnd: new Date(Date.now() + 3 * DAY_MS),
      });

      const result = await deleteOwnedData(db, player.userId);

      expect(result).toEqual({ ok: false, reason: "subscription_active" });
      expect(await ownedRows(db, player.userId)).toEqual(ONE_OF_EACH);
    },
  );

  dbTest(
    "allows deletion once a canceled subscription is past its period end",
    async ({ db }) => {
      const player = await seedPlayer(db);
      await insertSubscription(db, player.userId, {
        status: "canceled",
        currentPeriodEnd: new Date(Date.now() - DAY_MS),
        benefitsRevoked: true,
      });

      const result = await deleteOwnedData(db, player.userId);

      expect(result).toEqual({ ok: true });
      expect(await ownedRows(db, player.userId)).toEqual(NONE);
    },
  );
});
