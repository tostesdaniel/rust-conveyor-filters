import "server-only";

import { db } from "@/db";
import { and, eq, inArray, sql } from "drizzle-orm";

import { account, user } from "@/db/schema";

const DISCORD_PROVIDER_ID = "discord";

export interface UserRecord {
  id: string;
  username: string | null;
  name: string;
  image: string | null;
  createdAt: Date;
  steamId: string | null;
  hasDiscord: boolean;
  isSubscriber: boolean;
  isDonator: boolean;
  isLegacyDonator: boolean;
  isServerBooster: boolean;
  isAdFree: boolean;
  verifiedType: string | null;
}

const userRecordColumns = {
  id: user.id,
  username: user.username,
  name: user.name,
  image: user.image,
  createdAt: user.createdAt,
  steamId: user.steamId,
  // Spelled out because Drizzle leaves column names unqualified in a single-table select.
  hasDiscord: sql<boolean>`exists (
    select 1 from "account"
    where "account"."user_id" = "user"."id"
      and "account"."provider_id" = ${DISCORD_PROVIDER_ID}
  )`,
  isSubscriber: user.isSubscriber,
  isDonator: user.isDonator,
  isLegacyDonator: user.isLegacyDonator,
  isServerBooster: user.isServerBooster,
  isAdFree: user.isAdFree,
  verifiedType: user.verifiedType,
};

export async function findUsersByIds(ids: string[]): Promise<UserRecord[]> {
  if (ids.length === 0) return [];
  return db
    .select(userRecordColumns)
    .from(user)
    .where(inArray(user.id, [...new Set(ids)]));
}

export async function findUserById(id: string): Promise<UserRecord | null> {
  const [row] = await db
    .select(userRecordColumns)
    .from(user)
    .where(eq(user.id, id));
  return row ?? null;
}

export async function findUserByUsername(
  username: string,
): Promise<UserRecord | null> {
  const [row] = await db
    .select(userRecordColumns)
    .from(user)
    .where(eq(user.username, username));
  return row ?? null;
}

export async function findLinkedDiscordId(
  userId: string,
): Promise<string | null> {
  const [row] = await db
    .select({ accountId: account.accountId })
    .from(account)
    .where(
      and(
        eq(account.userId, userId),
        eq(account.providerId, DISCORD_PROVIDER_ID),
      ),
    );
  return row?.accountId ?? null;
}

export async function findUserIdByVerifiedEmail(
  email: string,
): Promise<string | null> {
  const [row] = await db
    .select({ id: user.id })
    .from(user)
    .where(
      and(eq(user.email, email.toLowerCase()), eq(user.emailVerified, true)),
    );
  return row?.id ?? null;
}

export async function countAllUsers(): Promise<number> {
  return db.$count(user);
}

export async function updateUserColumns(
  userId: string,
  values: Partial<
    Pick<
      typeof user.$inferInsert,
      "isSubscriber" | "isDonator" | "isServerBooster" | "verifiedType"
    >
  >,
): Promise<void> {
  await db
    .update(user)
    .set({ ...values, updatedAt: new Date() })
    .where(eq(user.id, userId));
}
