import { randomUUID } from "node:crypto";
import { STEAM_PROVIDER_ID } from "@/auth/steam/plugin";
import type { Database } from "@/db/types";
import { deleteOwnedData } from "@/server/users/account-deletion";
import { TRPCError } from "@trpc/server";
import { and, asc, count, desc, eq, gt, ilike, ne, or, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";

import type { BadgeType } from "@/types/badges";
import {
  account,
  adminAudit,
  filters,
  paynowCustomers,
  session,
  subscriptions,
  user,
} from "@/db/schema";

const ADMIN_FLAGS = [
  "verifiedType",
  "isAdFree",
  "isLegacyDonator",
  "isDonator",
] as const;

export const ADMIN_BADGES = [
  "official",
  "content_creator",
] as const satisfies readonly `${BadgeType}`[];

export type AdminBadge = (typeof ADMIN_BADGES)[number];

export type FlagChanges = Partial<{
  verifiedType: AdminBadge | null;
  isAdFree: boolean;
  isLegacyDonator: boolean;
  isDonator: boolean;
}>;

interface AuditEntry {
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

export async function getUserDetail(db: Database, userId: string) {
  const row = await findUserOrThrow(db, userId);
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
    user: row,
    accounts,
    subscription: subscription ?? null,
    paynowCustomerId: customer?.paynowCustomerId ?? null,
    filterCount: filterCount?.value ?? 0,
    sessions,
    audit,
  };
}

async function recordAudit(db: Database, entry: AuditEntry) {
  await db.insert(adminAudit).values(entry);
}

async function findUserOrThrow(db: Database, userId: string) {
  const [row] = await db.select().from(user).where(eq(user.id, userId));
  if (!row) throw new TRPCError({ code: "NOT_FOUND", message: "No such user" });
  return row;
}

function banFields(row: typeof user.$inferSelect) {
  return {
    banned: row.banned ?? false,
    banReason: row.banReason,
    banExpires: row.banExpires,
  };
}

/** Bans the user and ends every session they have. */
export async function banUser(
  db: Database,
  adminUserId: string,
  userId: string,
  ban: { reason: string; expiresAt?: Date | null },
) {
  await db.transaction(async (tx) => {
    const current = await findUserOrThrow(tx, userId);
    const [updated] = await tx
      .update(user)
      .set({
        banned: true,
        banReason: ban.reason,
        banExpires: ban.expiresAt ?? null,
        updatedAt: new Date(),
      })
      .where(eq(user.id, userId))
      .returning();
    await tx.delete(session).where(eq(session.userId, userId));
    await recordAudit(tx, {
      adminUserId,
      action: "ban",
      targetUserId: userId,
      before: banFields(current),
      after: banFields(updated!),
    });
  });
}

export async function unbanUser(
  db: Database,
  adminUserId: string,
  userId: string,
) {
  await db.transaction(async (tx) => {
    const current = await findUserOrThrow(tx, userId);
    const [updated] = await tx
      .update(user)
      .set({
        banned: false,
        banReason: null,
        banExpires: null,
        updatedAt: new Date(),
      })
      .where(eq(user.id, userId))
      .returning();
    await recordAudit(tx, {
      adminUserId,
      action: "unban",
      targetUserId: userId,
      before: banFields(current),
      after: banFields(updated!),
    });
  });
}

export async function revokeSessions(
  db: Database,
  adminUserId: string,
  userId: string,
) {
  await db.transaction(async (tx) => {
    await findUserOrThrow(tx, userId);
    const revoked = await tx
      .delete(session)
      .where(eq(session.userId, userId))
      .returning({ id: session.id });
    await recordAudit(tx, {
      adminUserId,
      action: "revoke_sessions",
      targetUserId: userId,
      before: { sessions: revoked.length },
      after: { sessions: 0 },
    });
  });
}

/** Links a Steam account by hand, replacing any Steam account the user had. */
export async function linkSteam(
  db: Database,
  adminUserId: string,
  userId: string,
  steamId: string,
) {
  await db.transaction(async (tx) => {
    const current = await findUserOrThrow(tx, userId);
    const [ownerRow] = await tx
      .select({ id: user.id })
      .from(user)
      .where(and(eq(user.steamId, steamId), ne(user.id, userId)));
    const [ownerAccount] = await tx
      .select({ userId: account.userId })
      .from(account)
      .where(
        and(
          eq(account.providerId, STEAM_PROVIDER_ID),
          eq(account.accountId, steamId),
          ne(account.userId, userId),
        ),
      );
    if (ownerRow || ownerAccount) {
      throw new TRPCError({
        code: "CONFLICT",
        message: "Another user already has this Steam account",
      });
    }

    await tx
      .delete(account)
      .where(
        and(
          eq(account.userId, userId),
          eq(account.providerId, STEAM_PROVIDER_ID),
          ne(account.accountId, steamId),
        ),
      );
    await tx
      .insert(account)
      .values({
        id: randomUUID(),
        userId,
        providerId: STEAM_PROVIDER_ID,
        accountId: steamId,
      })
      .onConflictDoNothing();
    await tx
      .update(user)
      .set({ steamId, updatedAt: new Date() })
      .where(eq(user.id, userId));
    await recordAudit(tx, {
      adminUserId,
      action: "link_steam",
      targetUserId: userId,
      before: { steamId: current.steamId },
      after: { steamId },
    });
  });
}

export async function setFlags(
  db: Database,
  adminUserId: string,
  userId: string,
  changes: FlagChanges,
) {
  await db.transaction(async (tx) => {
    const current = await findUserOrThrow(tx, userId);
    const before: Record<string, unknown> = {};
    const after: Record<string, unknown> = {};
    for (const flag of ADMIN_FLAGS) {
      const next = changes[flag];
      if (next === undefined || next === current[flag]) continue;
      before[flag] = current[flag];
      after[flag] = next;
    }
    if (Object.keys(after).length === 0) return;

    await tx
      .update(user)
      .set({ ...after, updatedAt: new Date() })
      .where(eq(user.id, userId));
    await recordAudit(tx, {
      adminUserId,
      action: "set_flags",
      targetUserId: userId,
      before,
      after,
    });
  });
}

/** Deletes the user and what they own, unless a subscription is still paid for. */
export async function deleteUser(
  db: Database,
  adminUserId: string,
  userId: string,
) {
  if (userId === adminUserId) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: "You can't delete your own user",
    });
  }
  await db.transaction(async (tx) => {
    const current = await findUserOrThrow(tx, userId);
    const owned = await deleteOwnedData(tx, userId);
    if (!owned.ok) {
      throw new TRPCError({
        code: "CONFLICT",
        message: "This user's subscription is still paid for",
      });
    }
    await tx.delete(user).where(eq(user.id, userId));
    await recordAudit(tx, {
      adminUserId,
      action: "delete_user",
      targetUserId: userId,
      before: {
        username: current.username,
        email: current.email,
        steamId: current.steamId,
      },
      after: {},
    });
  });
}
