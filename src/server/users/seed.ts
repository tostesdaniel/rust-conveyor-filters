import { clerkClient } from "@clerk/nextjs/server";

import type { VerifiedType } from "@/types/badges";

// No "server-only" here: the seed script runs outside Next.js.

export type SeedUser = {
  username: string;
  email: string;
  displayName: string;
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
  users: SeedUser[],
): Promise<SeedUserResult[]> {
  const clerk = await clerkClient();
  const results: SeedUserResult[] = [];

  for (const user of users) {
    const existing = await clerk.users.getUserList({
      username: [user.username],
    });
    let found = existing.data[0];
    const created = !found;
    if (!found) {
      found = await clerk.users.createUser({
        emailAddress: [user.email],
        username: user.username,
        firstName: user.displayName,
        password: user.password,
        skipPasswordChecks: true,
        publicMetadata: user.verifiedType
          ? { verifiedType: user.verifiedType }
          : {},
      });
    }
    results.push({ username: user.username, id: found.id, created });
  }

  return results;
}
