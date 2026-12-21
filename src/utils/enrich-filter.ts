import { clerkClient, type User } from "@clerk/nextjs/server";

import { BadgeType } from "@/types/badges";
import type { ConveyorFilter, ConveyorFilterWithAuthor } from "@/types/filter";
import { getRedis } from "@/lib/redis";

export type AuthorSummary = {
  displayName: string | null;
  username: string | null;
  badges: BadgeType[];
};

// Also how long a renamed user or a badge changed outside this app stays stale.
const AUTHOR_TTL_SECONDS = 5 * 60;
const CLERK_MAX_USERS_PER_REQUEST = 500;

const authorKey = (userId: string) => `author:v1:${userId}`;

export function clerkUserToAuthorDisplay(user: User): string | null {
  const discordAccount = user.externalAccounts?.find(
    (account: { provider: string }) => account.provider === "oauth_discord",
  );
  if (discordAccount) {
    return discordAccount.username ?? null;
  }
  return user.username ?? null;
}

export function clerkUserToBadges(user: User): BadgeType[] {
  const badges: BadgeType[] = [];
  const verifiedType = user.publicMetadata?.verifiedType as
    BadgeType | undefined;
  if (verifiedType) {
    badges.push(verifiedType);
  }
  const meta = user.publicMetadata as UserPublicMetadata | undefined;
  if (meta?.isSubscriber) {
    badges.push(BadgeType.SUPPORTER);
  } else if (meta?.isDonator || meta?.isLegacyDonator) {
    badges.push(BadgeType.DONATOR);
  }
  if (meta?.isServerBooster) {
    badges.push(BadgeType.SERVER_BOOSTER);
  }
  return badges;
}

async function readCachedAuthors(ids: string[]) {
  const cached = new Map<string, AuthorSummary | null>();
  const redis = getRedis();
  if (!redis) return cached;
  try {
    const values = await redis.mGet(ids.map(authorKey));
    values.forEach((value, index) => {
      if (value !== null) cached.set(ids[index], JSON.parse(value));
    });
  } catch {
    // Clerk answers for whatever Redis can't.
  }
  return cached;
}

async function writeCachedAuthors(authors: Map<string, AuthorSummary | null>) {
  const redis = getRedis();
  if (!redis) return;
  try {
    await Promise.all(
      [...authors].map(([id, author]) =>
        redis.set(authorKey(id), JSON.stringify(author), {
          expiration: { type: "EX", value: AUTHOR_TTL_SECONDS },
        }),
      ),
    );
  } catch {
    // The next request asks Clerk again.
  }
}

async function fetchAuthors(ids: string[]) {
  const client = await clerkClient();
  const { data } = await client.users.getUserList({
    userId: ids,
    limit: ids.length,
  });
  const users = new Map(data.map((user: User) => [user.id, user]));
  return new Map(
    ids.map((id) => {
      const user = users.get(id);
      return [
        id,
        user
          ? {
              displayName: clerkUserToAuthorDisplay(user),
              username: user.username ?? null,
              badges: clerkUserToBadges(user),
            }
          : null,
      ] as const;
    }),
  );
}

/** Ids that Clerk doesn't know, or couldn't be asked about, are left out. */
export async function getAuthorsByIds(
  userIds: string[],
): Promise<Map<string, AuthorSummary>> {
  const ids = [...new Set(userIds)];
  if (ids.length === 0) return new Map();

  const authors = await readCachedAuthors(ids);
  const missing = ids.filter((id) => !authors.has(id));
  const chunks: string[][] = [];
  for (let i = 0; i < missing.length; i += CLERK_MAX_USERS_PER_REQUEST) {
    chunks.push(missing.slice(i, i + CLERK_MAX_USERS_PER_REQUEST));
  }

  await Promise.all(
    chunks.map(async (chunk) => {
      try {
        const fetched = await fetchAuthors(chunk);
        for (const [id, author] of fetched) authors.set(id, author);
        await writeCachedAuthors(fetched);
      } catch (error) {
        console.error("[authors] Clerk lookup failed", error);
      }
    }),
  );

  return new Map(
    [...authors].filter(
      (entry): entry is [string, AuthorSummary] => entry[1] !== null,
    ),
  );
}

export async function forgetAuthor(userId: string) {
  try {
    await getRedis()?.del(authorKey(userId));
  } catch {
    // The entry expires on its own.
  }
}

export async function enrichWithAuthor(
  filters: ConveyorFilter[],
): Promise<ConveyorFilterWithAuthor[]> {
  const authors = await getAuthorsByIds(
    filters.map((filter) => filter.authorId),
  );

  return filters.map((filter) => {
    const author = authors.get(filter.authorId);
    return {
      ...filter,
      author: author?.displayName ?? null,
      badges: author?.badges ?? [],
      creatorUsername: author?.username ?? null,
    };
  });
}
