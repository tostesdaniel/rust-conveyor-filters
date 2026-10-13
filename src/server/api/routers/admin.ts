import { searchUsers } from "@/data/admin-users";
import { adminProcedure, createTRPCRouter } from "@/server/api/trpc";
import {
  ADMIN_BADGES,
  banUser,
  deleteUser,
  getUserDetail,
  linkSteam,
  revokeSessions,
  setFlags,
  unbanUser,
} from "@/services/admin-users";
import { updateUserCountChannel } from "@/services/discord-bot";
import { z } from "zod";

const userIdInput = z.object({ userId: z.string().min(1) });

export const adminRouter = createTRPCRouter({
  searchUsers: adminProcedure
    .input(z.object({ query: z.string().max(200) }))
    .query(({ ctx, input }) => searchUsers(ctx.db, input.query)),

  getUser: adminProcedure
    .input(userIdInput)
    .query(({ ctx, input }) => getUserDetail(ctx.db, input.userId)),

  setFlags: adminProcedure
    .input(
      userIdInput.extend({
        verifiedType: z.enum(ADMIN_BADGES).nullable().optional(),
        isAdFree: z.boolean().optional(),
        isLegacyDonator: z.boolean().optional(),
        isDonator: z.boolean().optional(),
      }),
    )
    .mutation(({ ctx, input: { userId, ...changes } }) =>
      setFlags(ctx.db, ctx.adminUserId, userId, changes),
    ),

  banUser: adminProcedure
    .input(
      userIdInput.extend({
        reason: z.string().trim().min(1).max(500),
        expiresAt: z.date().nullable().optional(),
      }),
    )
    .mutation(({ ctx, input: { userId, ...ban } }) =>
      banUser(ctx.db, ctx.adminUserId, userId, ban),
    ),

  unbanUser: adminProcedure
    .input(userIdInput)
    .mutation(({ ctx, input }) =>
      unbanUser(ctx.db, ctx.adminUserId, input.userId),
    ),

  linkSteam: adminProcedure
    .input(
      userIdInput.extend({
        steamId: z
          .string()
          .trim()
          .regex(/^\d{17}$/, "A SteamID64 has 17 digits"),
      }),
    )
    .mutation(({ ctx, input }) =>
      linkSteam(ctx.db, ctx.adminUserId, input.userId, input.steamId),
    ),

  revokeSessions: adminProcedure
    .input(userIdInput)
    .mutation(({ ctx, input }) =>
      revokeSessions(ctx.db, ctx.adminUserId, input.userId),
    ),

  deleteUser: adminProcedure
    .input(userIdInput)
    .mutation(async ({ ctx, input }) => {
      await deleteUser(ctx.db, ctx.adminUserId, input.userId);
      void updateUserCountChannel().catch((error: unknown) => {
        console.error("admin: user count update failed", error);
      });
    }),
});
