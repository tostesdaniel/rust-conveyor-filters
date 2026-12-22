import "server-only";

import { deleteOwnedRows } from "@/data/account-deletion";
import { db } from "@/db";
import { and, eq } from "drizzle-orm";

import {
  cancelPaynowSubscription,
  getPaynowSubscription,
} from "@/lib/paynow/client";
import { subscriptions } from "@/db/schema";

/** Safe to run again if it fails partway. */
export async function eraseDeletedAccount(userId: string) {
  const active = await db
    .select({ paynowSubscriptionId: subscriptions.paynowSubscriptionId })
    .from(subscriptions)
    .where(
      and(
        eq(subscriptions.clerkUserId, userId),
        eq(subscriptions.status, "active"),
      ),
    );

  for (const { paynowSubscriptionId } of active) {
    try {
      await cancelPaynowSubscription(paynowSubscriptionId);
    } catch (error) {
      // An earlier attempt may have canceled it without updating our row.
      const { status } = await getPaynowSubscription(paynowSubscriptionId);
      if (status !== "canceled") throw error;
    }
    await db
      .update(subscriptions)
      .set({ status: "canceled", canceledAt: new Date() })
      .where(eq(subscriptions.paynowSubscriptionId, paynowSubscriptionId));
  }

  await db.transaction(async (tx) => {
    // The hourly job would look this user up in Clerk to revoke benefits.
    await tx
      .update(subscriptions)
      .set({ benefitsRevoked: true, updatedAt: new Date() })
      .where(eq(subscriptions.clerkUserId, userId));
    await deleteOwnedRows(tx, userId);
  });
}
