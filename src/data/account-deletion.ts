import type { db as Db } from "@/db";
import { eq, inArray } from "drizzle-orm";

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
  userCategories,
  userPreferences,
} from "@/db/schema";

type Transaction = Parameters<Parameters<typeof Db.transaction>[0]>[0];

/** Subscription rows are kept, and donations stay without the user ID. */
export async function deleteOwnedRows(db: Transaction, userId: string) {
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
  // Items, events, tags and other players' bookmarks of these filters cascade.
  await db.delete(filters).where(eq(filters.authorId, userId));
  await db.delete(subCategories).where(eq(subCategories.userId, userId));
  await db.delete(userCategories).where(eq(userCategories.userId, userId));
  await db.delete(userPreferences).where(eq(userPreferences.userId, userId));
  await db.delete(feedback).where(eq(feedback.authorId, userId));
  await db
    .delete(paynowCustomers)
    .where(eq(paynowCustomers.clerkUserId, userId));

  await db
    .update(filters)
    .set({ forkedFromAuthorId: null })
    .where(eq(filters.forkedFromAuthorId, userId));
  await db
    .update(filterEvents)
    .set({ userId: null })
    .where(eq(filterEvents.userId, userId));
  await db
    .update(donations)
    .set({ userId: null })
    .where(eq(donations.userId, userId));
}
