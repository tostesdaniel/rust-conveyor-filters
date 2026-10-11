import "server-only";

import { redirect } from "next/navigation";
import { STEAM_GATE_PATH, type ViewerSession } from "@/auth/gate";
import type { BoosterUserSource } from "@/services/server-boosters";
import { auth, clerkClient, type User } from "@clerk/nextjs/server";

import type { BadgeType, Entitlements, VerifiedType } from "@/types/badges";
import { badgesFor } from "@/lib/badges";

import {
  clerkBoosterUserSource,
  entitlementsOf,
  linkedDiscordAccountOf,
} from "./clerk";

const USER_LIST_CHUNK = 100;

export type AuthorSummary = {
  id: string;
  username: string | null;
  displayName: string | null;
  badges: BadgeType[];
};

export type CreatorProfile = AuthorSummary & {
  username: string;
  imageUrl: string;
  createdAt: Date;
};

export type EntitlementUpdate = Partial<
  Pick<Entitlements, "isSubscriber" | "isDonator" | "isServerBooster"> & {
    verifiedType: VerifiedType;
  }
>;

function displayNameOf(user: User): string | null {
  const discord = linkedDiscordAccountOf(user);
  if (discord) {
    return discord.username ?? null;
  }
  return user.username ?? null;
}

function toAuthorSummary(user: User): AuthorSummary {
  return {
    id: user.id,
    username: user.username ?? null,
    displayName: displayNameOf(user),
    badges: badgesFor(entitlementsOf(user)),
  };
}

async function listUsersByIds(ids: string[]): Promise<User[][]> {
  const client = await clerkClient();
  const unique = [...new Set(ids)];
  const chunks: string[][] = [];
  for (let i = 0; i < unique.length; i += USER_LIST_CHUNK) {
    chunks.push(unique.slice(i, i + USER_LIST_CHUNK));
  }
  return Promise.all(
    chunks.map(async (chunk) => {
      const { data } = await client.users.getUserList({
        userId: chunk,
        limit: chunk.length,
      });
      return data;
    }),
  );
}

/** Clerk accounts predate the Steam gate, so they never need Steam. */
export async function getCurrentSession(): Promise<ViewerSession | null> {
  const { userId } = await auth();
  return userId ? { userId, needsSteam: false } : null;
}

/** Sends a signed-out visitor to sign-in, and a user without Steam to the gate, instead of returning. */
export async function requireUserId(): Promise<string> {
  const session = await getCurrentSession();
  if (session?.needsSteam) redirect(STEAM_GATE_PATH);
  const { userId } = await auth.protect();
  return userId;
}

export async function getAuthorsByIds(
  ids: string[],
): Promise<Map<string, AuthorSummary>> {
  if (ids.length === 0) return new Map();
  const chunks = await listUsersByIds(ids);
  return new Map(chunks.flat().map((user) => [user.id, toAuthorSummary(user)]));
}

export async function getUserByUsername(
  username: string,
): Promise<CreatorProfile | null> {
  const client = await clerkClient();
  const { data } = await client.users.getUserList({ username: [username] });
  const user = data[0];
  if (!user?.username) return null;
  return {
    ...toAuthorSummary(user),
    username: user.username,
    imageUrl: user.imageUrl,
    createdAt: new Date(user.createdAt),
  };
}

/** Users that can't be looked up are left out rather than failing the whole list. */
export async function getUsernamesByIds(
  ids: string[],
): Promise<Map<string, string>> {
  const client = await clerkClient();
  const unique = [...new Set(ids)];
  const usernames = new Map<string, string>();
  for (let i = 0; i < unique.length; i += USER_LIST_CHUNK) {
    const chunk = unique.slice(i, i + USER_LIST_CHUNK);
    let users: User[];
    try {
      ({ data: users } = await client.users.getUserList({
        userId: chunk,
        limit: chunk.length,
      }));
    } catch {
      continue;
    }
    for (const user of users) {
      if (user.username) usernames.set(user.id, user.username);
    }
  }
  return usernames;
}

/** Returns null when the user can't be looked up. */
export async function getDisplayName(userId: string): Promise<string | null> {
  let user: User;
  try {
    const client = await clerkClient();
    user = await client.users.getUser(userId);
  } catch {
    return null;
  }

  const primary = displayNameOf(user);
  if (primary) return primary;
  const first = user.firstName?.trim();
  const last = user.lastName?.trim();
  if (first && last) return `${first} ${last}`;
  if (first) return first;
  if (user.username) return user.username;
  const local = user.primaryEmailAddress?.emailAddress.split("@")[0];
  if (local) return local;
  return user.id;
}

/** Returns null when no Discord account is linked or the user can't be looked up. */
export async function getLinkedDiscordId(
  userId: string,
): Promise<string | null> {
  try {
    const client = await clerkClient();
    const user = await client.users.getUser(userId);
    return linkedDiscordAccountOf(user)?.providerUserId ?? null;
  } catch {
    return null;
  }
}

export async function findUserIdByEmail(email: string): Promise<string | null> {
  const client = await clerkClient();
  const { data } = await client.users.getUserList({ emailAddress: [email] });
  return data[0]?.id ?? null;
}

export async function countUsers(): Promise<number> {
  const client = await clerkClient();
  return client.users.getCount();
}

export async function setEntitlements(
  userId: string,
  update: EntitlementUpdate,
): Promise<void> {
  const client = await clerkClient();
  await client.users.updateUserMetadata(userId, { publicMetadata: update });
}

export async function setPaynowCustomerId(
  userId: string,
  paynowCustomerId: string,
): Promise<void> {
  const client = await clerkClient();
  await client.users.updateUserMetadata(userId, {
    publicMetadata: { paynowCustomerId },
  });
}

export async function getBoosterUserSource(): Promise<BoosterUserSource> {
  return clerkBoosterUserSource(await clerkClient());
}
