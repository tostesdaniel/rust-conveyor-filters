import { randomUUID } from "node:crypto";
import type { Database } from "@/db/types";
import { eq } from "drizzle-orm";

import type { VerifiedType } from "@/types/badges";
import { user } from "@/db/schema";

// No "server-only" here: the seed script runs outside Next.js.

export type SeedUser = {
  username: string;
  email: string;
  displayName: string;
  /** Kept in the seed data, but seed users sign in with no password. */
  password: string;
  verifiedType?: `${VerifiedType}`;
};

export type SeedUserResult = {
  username: string;
  id: string;
  created: boolean;
};

/** Looks each user up by Username and creates only the missing ones. Never deletes users. */
export async function findOrCreateSeedUsers(
  db: Database,
  users: SeedUser[],
): Promise<SeedUserResult[]> {
  const results: SeedUserResult[] = [];

  for (const seedUser of users) {
    const username = seedUser.username.toLowerCase();
    const [existing] = await db
      .select({ id: user.id })
      .from(user)
      .where(eq(user.username, username));
    if (existing) {
      results.push({ username: seedUser.username, id: existing.id, created: false });
      continue;
    }

    const [created] = await db
      .insert(user)
      .values({
        id: randomUUID(),
        name: seedUser.displayName,
        email: seedUser.email.toLowerCase(),
        username,
        verifiedType: seedUser.verifiedType ?? null,
      })
      .returning({ id: user.id });
    results.push({ username: seedUser.username, id: created!.id, created: true });
  }

  return results;
}
