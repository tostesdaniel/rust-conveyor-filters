import {
  STEAM_REQUIRED,
  viewerFromAuthSession,
  type ViewerSession,
} from "@/auth/gate";
import { readHostConfig, type HostConfig } from "@/auth/host";
import { db } from "@/db";
import type { Database } from "@/db/types";
import { getCurrentSession } from "@/server/users";
import { checkUserOwnsFilter } from "@/services/filters";
import { initTRPC, TRPCError } from "@trpc/server";
import superjson from "superjson";
import { z, ZodError } from "zod";

/**
 * 1. CONTEXT
 *
 * This section defines the "contexts" that are available in the backend API.
 *
 * These allow you to access things when processing a request, like the database, the session, etc.
 *
 * This helper generates the "internals" for a tRPC context. The API handler and RSC clients each
 * wrap this and provides the required context.
 *
 * @see https://trpc.io/docs/server/context
 */
export const createTRPCContext = async (opts: {
  headers: Headers;
}): Promise<{
  db: Database;
  session: ViewerSession | null;
  userId: string | null;
  headers: Headers;
  host: HostConfig;
}> => {
  const host = readHostConfig(process.env);
  const session =
    host.kind === "admin"
      ? await getAdminHostSession(opts.headers)
      : await getCurrentSession();

  return {
    db,
    session,
    // Public procedures treat a user who still needs Steam as signed out.
    userId: session && !session.needsSteam ? session.userId : null,
    headers: opts.headers,
    host,
  };
};

// The admin host has no Clerk, so its sessions come from better-auth.
async function getAdminHostSession(headers: Headers) {
  const { auth } = await import("@/auth/server");
  return viewerFromAuthSession(await auth.api.getSession({ headers }));
}

/**
 * 2. INITIALIZATION
 *
 * This is where the tRPC API is initialized, connecting the context and transformer. We also parse
 * ZodErrors so that you get typesafety on the frontend if your procedure fails due to validation
 * errors on the backend.
 */
const t = initTRPC.context<typeof createTRPCContext>().create({
  transformer: superjson,
  errorFormatter({ shape, error }) {
    return {
      ...shape,
      data: {
        ...shape.data,
        zodError:
          error.cause instanceof ZodError ? error.cause.flatten() : null,
      },
    };
  },
});

/**
 * Create a server-side caller.
 *
 * @see https://trpc.io/docs/server/server-side-calls
 */
export const createCallerFactory = t.createCallerFactory;

/**
 * Create a router.
 *
 * @see https://trpc.io/docs/server/routers
 */
export const createTRPCRouter = t.router;

/**
 * 3. ROUTER & PROCEDURE (THE IMPORTANT BIT)
 *
 * These are the pieces you use to build your tRPC API. You should import these a lot in the
 * "/src/server/api/routers" directory.
 */

/**
 * Public (unauthenticated) procedure
 *
 * This is the base piece you use to build new queries and mutations on your tRPC API. It does not
 * guarantee that a user querying is authorized, but you can still access user session data if they
 * are logged in.
 */
export const publicProcedure = t.procedure;

/**
 * Protected (authenticated) procedure
 *
 * If you want a query or mutation to ONLY be accessible to logged in users, use this. It verifies
 * the session is valid and guarantees `ctx.userId` is not null. A user who signed in without Steam
 * gets `STEAM_REQUIRED`.
 *
 * @see https://trpc.io/docs/procedures
 */
export const protectedProcedure = t.procedure.use(({ ctx, next }) => {
  if (!ctx.session) {
    throw new TRPCError({ code: "UNAUTHORIZED" });
  }
  if (ctx.session.needsSteam) {
    throw new TRPCError({ code: "FORBIDDEN", message: STEAM_REQUIRED });
  }
  return next({
    ctx: {
      userId: ctx.session.userId,
    },
  });
});

/** Admin host only, for a user on `ADMIN_USER_IDS`. */
export const adminProcedure = t.procedure.use(({ ctx, next }) => {
  if (ctx.host.kind !== "admin") {
    throw new TRPCError({ code: "NOT_FOUND" });
  }
  if (!ctx.userId || !ctx.host.adminUserIds.includes(ctx.userId)) {
    throw new TRPCError({ code: "FORBIDDEN" });
  }
  return next({ ctx: { adminUserId: ctx.userId } });
});

/**
 * Procedure that ensures user owns the filter
 */
export const ownsFilterProcedure = protectedProcedure
  .input(z.object({ filterId: z.number() }))
  .use(async ({ ctx, input, next }) => {
    const ownsFilter = await checkUserOwnsFilter(input.filterId, ctx.userId);

    if (!ownsFilter) {
      throw new TRPCError({
        code: "FORBIDDEN",
        message: "You do not own this filter",
      });
    }

    return next({
      ctx: {
        ...ctx,
        filterId: input.filterId,
      },
    });
  });
