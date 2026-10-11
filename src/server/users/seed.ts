import { clerkClient } from "@clerk/nextjs/server";

import type { VerifiedType } from "@/types/badges";

// No "server-only" here: the seed script runs outside Next.js.

export type SeedUser = {
  username: string;
  email: string;
  displayName: string;
  password: string;
  verifiedType: VerifiedType;
};

/** Deletes the existing users, then creates these and returns their IDs in order. */
export async function recreateSeedUsers(users: SeedUser[]): Promise<string[]> {
  const clerk = await clerkClient();
  const existing = await clerk.users.getUserList();
  await Promise.all(
    existing.data.map((user) => clerk.users.deleteUser(user.id)),
  );

  const created = await Promise.all(
    users.map((user) =>
      clerk.users.createUser({
        emailAddress: [user.email],
        username: user.username,
        firstName: user.displayName,
        password: user.password,
        skipPasswordChecks: true,
        publicMetadata: { verifiedType: user.verifiedType },
      }),
    ),
  );
  return created.map((user) => user.id);
}
