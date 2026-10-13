import type { Database } from "@/db/types";
import { and, count, eq, gt, inArray, or, sql } from "drizzle-orm";

import {
  bookmarks,
  donations,
  feedback,
  filterEvents,
  filters,
  filterTagProposals,
  paynowCustomers,
  sharedFilters,
  shareTokens,
  subCategories,
  subscriptions,
  userCategories,
  userPreferences,
} from "@/db/schema";

export type DeleteOwnedDataResult =
  | { ok: true }
  | { ok: false; reason: "subscription_active" };

export interface DeletionSummary {
  filters: number;
  publicFilters: number;
  subscriptionActive: boolean;
}

/** What Delete account would remove, and whether a subscription blocks it. */
export async function getDeletionSummary(
  db: Database,
  userId: string,
  now = new Date(),
): Promise<DeletionSummary> {
  const [counts] = await db
    .select({
      filters: count(),
      publicFilters:
        sql<number>`count(*) filter (where ${filters.isPublic})`.mapWith(
          Number,
        ),
    })
    .from(filters)
    .where(eq(filters.authorId, userId));
  return {
    filters: counts?.filters ?? 0,
    publicFilters: counts?.publicFilters ?? 0,
    subscriptionActive: await hasPaidSubscription(db, userId, now),
  };
}

/**
 * Removes everything the player owns, in one transaction, unless a
 * subscription is still paid for.
 */
export async function deleteOwnedData(
  db: Database,
  userId: string,
  now = new Date(),
): Promise<DeleteOwnedDataResult> {
  return db.transaction(async (tx) => {
    if (await hasPaidSubscription(tx, userId, now)) {
      return { ok: false, reason: "subscription_active" };
    }

    const owned = await tx
      .select({ id: filters.id })
      .from(filters)
      .where(eq(filters.authorId, userId));
    const filterIds = owned.map((row) => row.id);
    if (filterIds.length > 0) {
      await tx
        .delete(filterTagProposals)
        .where(inArray(filterTagProposals.exampleFilterId, filterIds));
    }

    await tx.delete(sharedFilters).where(eq(sharedFilters.senderId, userId));
    await tx.delete(shareTokens).where(eq(shareTokens.userId, userId));
    await tx.delete(bookmarks).where(eq(bookmarks.authorId, userId));
    // Items, events, tag assignments and other players' bookmarks of these filters cascade.
    await tx.delete(filters).where(eq(filters.authorId, userId));
    await tx.delete(subCategories).where(eq(subCategories.userId, userId));
    await tx.delete(userCategories).where(eq(userCategories.userId, userId));
    await tx.delete(userPreferences).where(eq(userPreferences.userId, userId));
    await tx.delete(feedback).where(eq(feedback.authorId, userId));
    await tx.delete(paynowCustomers).where(eq(paynowCustomers.userId, userId));

    await tx
      .update(filterEvents)
      .set({ userId: null })
      .where(eq(filterEvents.userId, userId));
    await tx
      .update(donations)
      .set({ userId: null })
      .where(eq(donations.userId, userId));

    return { ok: true };
  });
}

async function hasPaidSubscription(db: Database, userId: string, now: Date) {
  const [row] = await db
    .select({ id: subscriptions.id })
    .from(subscriptions)
    .where(
      and(
        eq(subscriptions.userId, userId),
        or(
          eq(subscriptions.status, "active"),
          and(
            eq(subscriptions.status, "canceled"),
            eq(subscriptions.benefitsRevoked, false),
            gt(subscriptions.currentPeriodEnd, now),
          ),
        ),
      ),
    )
    .limit(1);
  return row !== undefined;
}
