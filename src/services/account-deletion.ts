import {
  countOwnedFilters,
  deleteOwnedRows,
  hasPaidSubscription,
} from "@/data/account-deletion";
import type { Database } from "@/db/types";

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
  return {
    ...(await countOwnedFilters(db, userId)),
    subscriptionActive: await hasPaidSubscription(db, userId, now),
  };
}

/** Removes everything the player owns, in one transaction, unless a subscription is still paid for. */
export async function deleteOwnedData(
  db: Database,
  userId: string,
  now = new Date(),
): Promise<DeleteOwnedDataResult> {
  return db.transaction(async (tx) => {
    if (await hasPaidSubscription(tx, userId, now)) {
      return { ok: false, reason: "subscription_active" };
    }
    await deleteOwnedRows(tx, userId);
    return { ok: true };
  });
}
