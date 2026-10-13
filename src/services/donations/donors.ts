import { isPlaceholderEmail } from "@/auth/placeholder-email";
import type { Database } from "@/db/types";
import { and, eq, isNull, sql } from "drizzle-orm";

import { donations, user } from "@/db/schema";

import { matchDonor, normalizeEmail } from "./donor-match";

/** Gives the user every unclaimed donation paid with their email, and the Donator badge if there were any. Returns how many. */
export async function creditEarlierDonations(
  db: Database,
  donor: { id: string; email: string },
): Promise<number> {
  const email = normalizeEmail(donor.email);
  if (!email || isPlaceholderEmail(email)) return 0;

  return db.transaction(async (tx) => {
    const credited = await tx
      .update(donations)
      .set({ userId: donor.id })
      .where(
        and(
          isNull(donations.userId),
          eq(sql`lower(${donations.email})`, email),
        ),
      )
      .returning({ id: donations.id });
    if (credited.length > 0) {
      await tx
        .update(user)
        .set({ isDonator: true, updatedAt: new Date() })
        .where(eq(user.id, donor.id));
    }
    return credited.length;
  });
}

/** Stores a Ko-fi or Buy Me a Coffee payment, crediting the user whose verified email paid. */
export async function recordDonation(
  db: Database,
  donation: Omit<typeof donations.$inferInsert, "userId">,
): Promise<typeof donations.$inferSelect> {
  const email = donation.email ? normalizeEmail(donation.email) : null;

  return db.transaction(async (tx) => {
    const candidates = email
      ? await tx
          .select({
            id: user.id,
            email: user.email,
            emailVerified: user.emailVerified,
          })
          .from(user)
          .where(eq(sql`lower(${user.email})`, email))
      : [];
    const userId = email ? matchDonor(email, candidates) : null;

    const [row] = await tx
      .insert(donations)
      .values({ ...donation, email, userId })
      .returning();
    if (userId) {
      await tx
        .update(user)
        .set({ isDonator: true, updatedAt: new Date() })
        .where(eq(user.id, userId));
    }
    return row!;
  });
}
