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

export async function countOwnedFilters(db: Database, userId: string) {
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
  };
}

/** Active, or canceled with benefits still running past `now`. */
export async function hasPaidSubscription(
  db: Database,
  userId: string,
  now: Date,
) {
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

/** Deletes the player's own rows and detaches the ones that outlive them. Subscription rows stay. */
export async function deleteOwnedRows(db: Database, userId: string) {
  const owned = await db
    .select({ id: filters.id })
    .from(filters)
    .where(eq(filters.authorId, userId));
  const filterIds = owned.map((row) => row.id);
  if (filterIds.length > 0) {
    await db
      .delete(filterTagProposals)
      .where(inArray(filterTagProposals.exampleFilterId, filterIds));
  }

  await db.delete(sharedFilters).where(eq(sharedFilters.senderId, userId));
  await db.delete(shareTokens).where(eq(shareTokens.userId, userId));
  await db.delete(bookmarks).where(eq(bookmarks.authorId, userId));
  // Items, events, tag assignments and other players' bookmarks of these filters cascade.
  await db.delete(filters).where(eq(filters.authorId, userId));
  await db.delete(subCategories).where(eq(subCategories.userId, userId));
  await db.delete(userCategories).where(eq(userCategories.userId, userId));
  await db.delete(userPreferences).where(eq(userPreferences.userId, userId));
  await db.delete(feedback).where(eq(feedback.authorId, userId));
  await db.delete(paynowCustomers).where(eq(paynowCustomers.userId, userId));

  await db
    .update(filterEvents)
    .set({ userId: null })
    .where(eq(filterEvents.userId, userId));
  await db
    .update(donations)
    .set({ userId: null })
    .where(eq(donations.userId, userId));
}
