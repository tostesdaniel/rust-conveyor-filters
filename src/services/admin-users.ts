import {
  deleteUserRow,
  deleteUserSessions,
  findUserDetail,
  findUserRow,
  insertAdminAudit,
  isSteamIdTaken,
  replaceSteamAccount,
  updateUserRow,
  type UserRow,
} from "@/data/admin-users";
import type { Database } from "@/db/types";
import { deleteOwnedData } from "@/services/account-deletion";
import { TRPCError } from "@trpc/server";

import type { BadgeType } from "@/types/badges";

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

async function findUserOrThrow(db: Database, userId: string) {
  const row = await findUserRow(db, userId);
  if (!row) throw new TRPCError({ code: "NOT_FOUND", message: "No such user" });
  return row;
}

export async function getUserDetail(db: Database, userId: string) {
  const row = await findUserOrThrow(db, userId);
  return { user: row, ...(await findUserDetail(db, userId)) };
}

function banFields(row: UserRow) {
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
    const updated = await updateUserRow(tx, userId, {
      banned: true,
      banReason: ban.reason,
      banExpires: ban.expiresAt ?? null,
    });
    await deleteUserSessions(tx, userId);
    await insertAdminAudit(tx, {
      adminUserId,
      action: "ban",
      targetUserId: userId,
      before: banFields(current),
      after: banFields(updated),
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
    const updated = await updateUserRow(tx, userId, {
      banned: false,
      banReason: null,
      banExpires: null,
    });
    await insertAdminAudit(tx, {
      adminUserId,
      action: "unban",
      targetUserId: userId,
      before: banFields(current),
      after: banFields(updated),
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
    const revoked = await deleteUserSessions(tx, userId);
    await insertAdminAudit(tx, {
      adminUserId,
      action: "revoke_sessions",
      targetUserId: userId,
      before: { sessions: revoked },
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
    if (await isSteamIdTaken(tx, steamId, userId)) {
      throw new TRPCError({
        code: "CONFLICT",
        message: "Another user already has this Steam account",
      });
    }

    await replaceSteamAccount(tx, userId, steamId);
    await updateUserRow(tx, userId, { steamId });
    await insertAdminAudit(tx, {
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

    await updateUserRow(tx, userId, after);
    await insertAdminAudit(tx, {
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
    await deleteUserRow(tx, userId);
    await insertAdminAudit(tx, {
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
