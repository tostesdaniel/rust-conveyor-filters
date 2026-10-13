import { createTRPCRouter, protectedProcedure } from "@/server/api/trpc";
import { getDeletionSummary } from "@/server/users/account-deletion";

export const accountRouter = createTRPCRouter({
  deletionSummary: protectedProcedure.query(({ ctx }) =>
    getDeletionSummary(ctx.db, ctx.userId),
  ),
});
