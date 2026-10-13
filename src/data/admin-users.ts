import "server-only";

import { randomUUID } from "node:crypto";
import { STEAM_PROVIDER_ID } from "@/auth/steam/plugin";
import type { Database } from "@/db/types";
import { and, asc, count, desc, eq, gt, ilike, ne, or, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";

import {
  account,
  adminAudit,
  filters,
  paynowCustomers,
  session,
  subscriptions,
  user,
} from "@/db/schema";

export type UserRow = typeof user.$inferSelect;

export interface AdminAuditEntry {
  adminUserId: string;
  action: string;
  targetUserId: string;
  before: Record<string, unknown>;
  after: Record<string, unknown>;
}

const SEARCH_LIMIT = 25;
const AUDIT_HISTORY_LIMIT = 200;

/** Matches part of a Username or email, or a whole SteamID or user ID. */
export async function searchUsers(db: Database, query: string) {
  const term = query.trim();
  if (!term) return [];
  const pattern = `%${term.replace(/[\\%_]/g, "\\$&")}%`;
  return db
    .select({
      id: user.id,
      name: user.name,
      username: user.username,
      email: user.email,
      image: user.image,
      steamId: user.steamId,
      banned: user.banned,
    })
    .from(user)
    .where(
      or(
        ilike(user.username, pattern),
        ilike(user.email, pattern),
        eq(user.steamId, term),
        eq(user.id, term),
      ),
    )
    .orderBy(asc(user.username))
    .limit(SEARCH_LIMIT);
}

export async function findUserRow(
  db: Database,
  userId: string,
): Promise<UserRow | null> {
  const [row] = await db.select().from(user).where(eq(user.id, userId));
  return row ?? null;
}

/** Everything the admin user page shows apart from the user row itself. */
export async function findUserDetail(db: Database, userId: string) {
  const adminUser = alias(user, "admin_user");

  const [accounts, [subscription], [customer], [filterCount], sessions, audit] =
    await Promise.all([
      db
        .select({
          providerId: account.providerId,
          accountId: account.accountId,
          createdAt: account.createdAt,
        })
        .from(account)
        .where(eq(account.userId, userId))
        .orderBy(asc(account.createdAt)),
      db
        .select()
        .from(subscriptions)
        .where(eq(subscriptions.userId, userId))
        .orderBy(desc(subscriptions.createdAt))
        .limit(1),
      db
        .select()
        .from(paynowCustomers)
        .where(eq(paynowCustomers.userId, userId)),
      db
        .select({ value: count() })
        .from(filters)
        .where(eq(filters.authorId, userId)),
      db
        .select({
          id: session.id,
          createdAt: session.createdAt,
          expiresAt: session.expiresAt,
          ipAddress: session.ipAddress,
          userAgent: session.userAgent,
        })
        .from(session)
        .where(
          and(eq(session.userId, userId), gt(session.expiresAt, sql`now()`)),
        )
        .orderBy(desc(session.createdAt)),
      db
        .select({
          id: adminAudit.id,
          action: adminAudit.action,
          adminUserId: adminAudit.adminUserId,
          adminName: adminUser.name,
          before: adminAudit.before,
          after: adminAudit.after,
          createdAt: adminAudit.createdAt,
        })
        .from(adminAudit)
        .leftJoin(adminUser, eq(adminUser.id, adminAudit.adminUserId))
        .where(eq(adminAudit.targetUserId, userId))
        .orderBy(desc(adminAudit.id))
        .limit(AUDIT_HISTORY_LIMIT),
    ]);

  return {
    accounts,
    subscription: subscription ?? null,
    paynowCustomerId: customer?.paynowCustomerId ?? null,
    filterCount: filterCount?.value ?? 0,
    sessions,
    audit,
  };
}

export async function updateUserRow(
  db: Database,
  userId: string,
  values: Partial<typeof user.$inferInsert>,
): Promise<UserRow> {
  const [updated] = await db
    .update(user)
    .set({ ...values, updatedAt: new Date() })
    .where(eq(user.id, userId))
    .returning();
  return updated!;
}

export async function deleteUserRow(db: Database, userId: string) {
  await db.delete(user).where(eq(user.id, userId));
}

/** Returns how many sessions ended. */
export async function deleteUserSessions(db: Database, userId: string) {
  const revoked = await db
    .delete(session)
    .where(eq(session.userId, userId))
    .returning({ id: session.id });
  return revoked.length;
}

export async function insertAdminAudit(db: Database, entry: AdminAuditEntry) {
  await db.insert(adminAudit).values(entry);
}

/** Whether a user other than `userId` has this SteamID on their user row or a Steam account. */
export async function isSteamIdTaken(
  db: Database,
  steamId: string,
  userId: string,
) {
  const [ownerRow] = await db
    .select({ id: user.id })
    .from(user)
    .where(and(eq(user.steamId, steamId), ne(user.id, userId)));
  const [ownerAccount] = await db
    .select({ userId: account.userId })
    .from(account)
    .where(
      and(
        eq(account.providerId, STEAM_PROVIDER_ID),
        eq(account.accountId, steamId),
        ne(account.userId, userId),
      ),
    );
  return Boolean(ownerRow || ownerAccount);
}

/** Makes `steamId` the user's only Steam account. */
export async function replaceSteamAccount(
  db: Database,
  userId: string,
  steamId: string,
) {
  await db
    .delete(account)
    .where(
      and(
        eq(account.userId, userId),
        eq(account.providerId, STEAM_PROVIDER_ID),
        ne(account.accountId, steamId),
      ),
    );
  await db
    .insert(account)
    .values({
      id: randomUUID(),
      userId,
      providerId: STEAM_PROVIDER_ID,
      accountId: steamId,
    })
    .onConflictDoNothing();
}
