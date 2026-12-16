import "server-only";

import {
  findUserById,
  findUserByUsername,
  findUsersByIds,
  type UserRecord,
} from "@/data/users";

import type { BadgeType } from "@/types/badges";
import { badgesFor, entitlementsOf } from "@/lib/badges";
import { displayNameOf } from "@/lib/display-name";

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

function userDisplayName(user: UserRecord) {
  return displayNameOf({ ...user, hasSteam: !!user.steamId });
}

function toAuthorSummary(user: UserRecord): AuthorSummary {
  return {
    id: user.id,
    username: user.username,
    displayName: userDisplayName(user),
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

export async function getDisplayName(userId: string): Promise<string | null> {
  const user = await findUserById(userId);
  if (!user) return null;
  return userDisplayName(user) ?? user.id;
}
