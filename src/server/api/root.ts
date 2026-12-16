import { createCallerFactory, createTRPCRouter } from "@/server/api/trpc";

import { accountRouter } from "./routers/account";
import { adminRouter } from "./routers/admin";
import { billingRouter } from "./routers/billing";
import { bookmarkRouter } from "./routers/bookmark";
import { categoryRouter } from "./routers/category";
import { creatorRouter } from "./routers/creator";
import { feedbackRouter } from "./routers/feedback";
import { filterRouter } from "./routers/filter";
import { sharedFilterRouter } from "./routers/sharedFilter";
import { shareTokenRouter } from "./routers/shareToken";
import { statsRouter } from "./routers/stats";
import { tagRouter } from "./routers/tag";
import { userPreferencesRouter } from "./routers/user-preferences";

/**
 * Primary router for the server.
 *
 * All routers added in /api/routers should be manually added here.
 */
export const appRouter = createTRPCRouter({
  creator: creatorRouter,
  filter: filterRouter,
  bookmark: bookmarkRouter,
  category: categoryRouter,
  stats: statsRouter,
  shareToken: shareTokenRouter,
  sharedFilter: sharedFilterRouter,
  feedback: feedbackRouter,
  billing: billingRouter,
  tag: tagRouter,
  userPreferences: userPreferencesRouter,
  admin: adminRouter,
  account: accountRouter,
});

// export type definition of API
export type AppRouter = typeof appRouter;

/**
 * Create a server-side caller for the tRPC API.
 * @example
 * const trpc = createCaller(createContext);
 * const res = await trpc.filter.getAll();
 *       ^? Filter[]
 */
export const createCaller = createCallerFactory(appRouter);
