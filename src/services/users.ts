import "server-only";

import { databaseBoosterUserSource } from "@/data/boosters";
import {
  countAllUsers,
  findLinkedDiscordId,
  findUserById,
  findUserByUsername,
  findUsersByIds,
  updateUserColumns,
  type UserRecord,
} from "@/data/users";
import { db } from "@/db";
import type { BoosterUserSource } from "@/services/server-boosters";

import type { BadgeType, Entitlements, VerifiedType } from "@/types/badges";
import { badgesFor } from "@/lib/badges";

export type AuthorSummary = {
  id: string;
  username: string | null;
  displayName: string | null;
  badges: BadgeType[];
};

export type CreatorProfile = AuthorSummary & {
  username: string;
  imageUrl: string | null;
  createdAt: Date;
};

export type EntitlementUpdate = Partial<
  Pick<Entitlements, "isSubscriber" | "isDonator" | "isServerBooster"> & {
    verifiedType: VerifiedType;
  }
>;

// Without Steam or Discord, `user.name` may be a Google name, which is never shown.
function displayNameOf(user: UserRecord): string | null {
  if (user.steamId || user.hasDiscord) return user.name || user.username;
  return user.username;
}

function entitlementsOf(user: UserRecord): Entitlements {
  return {
    verifiedType: (user.verifiedType as VerifiedType | null) ?? null,
    isSubscriber: user.isSubscriber,
    isDonator: user.isDonator,
    isLegacyDonator: user.isLegacyDonator,
    isServerBooster: user.isServerBooster,
    isAdFree: user.isAdFree,
  };
}

function toAuthorSummary(user: UserRecord): AuthorSummary {
  return {
    id: user.id,
    username: user.username,
    displayName: displayNameOf(user),
    badges: badgesFor(entitlementsOf(user)),
  };
}

export async function getAuthorsByIds(
  ids: string[],
): Promise<Map<string, AuthorSummary>> {
  if (ids.length === 0) return new Map();
  const users = await findUsersByIds(ids);
  return new Map(users.map((user) => [user.id, toAuthorSummary(user)]));
}

export async function getUserByUsername(
  username: string,
): Promise<CreatorProfile | null> {
  const user = await findUserByUsername(username.toLowerCase());
  if (!user?.username) return null;
  return {
    ...toAuthorSummary(user),
    username: user.username,
    imageUrl: user.image,
    createdAt: user.createdAt,
  };
}

export async function getUsernamesByIds(
  ids: string[],
): Promise<Map<string, string>> {
  const users = await findUsersByIds(ids);
  const usernames = new Map<string, string>();
  for (const user of users) {
    if (user.username) usernames.set(user.id, user.username);
  }
  return usernames;
}

/** Returns null when the user doesn't exist. */
export async function getDisplayName(userId: string): Promise<string | null> {
  const user = await findUserById(userId);
  if (!user) return null;
  return displayNameOf(user) ?? user.id;
}

export async function getLinkedDiscordId(
  userId: string,
): Promise<string | null> {
  return findLinkedDiscordId(userId);
}

export async function countUsers(): Promise<number> {
  return countAllUsers();
}

export async function setEntitlements(
  userId: string,
  update: EntitlementUpdate,
): Promise<void> {
  await updateUserColumns(userId, update);
}

export async function getBoosterUserSource(): Promise<BoosterUserSource> {
  return databaseBoosterUserSource(db);
}
