import { createBrowser, createTestAuth, type Browser } from "@/auth/testing";
import { TRPCError } from "@trpc/server";
import { describe, expect, it, vi } from "vitest";

import {
  createCallerFactory,
  createTRPCContext,
  createTRPCRouter,
  protectedProcedure,
  publicProcedure,
} from "./trpc";

const current = vi.hoisted(() => ({
  auth: null as ReturnType<typeof createTestAuth>["auth"] | null,
}));

vi.mock("server-only", () => ({}));
vi.mock("@/db", () => ({ db: {} }));
vi.mock("@/services/filters", () => ({ checkUserOwnsFilter: vi.fn() }));
vi.mock("@/auth/server", () => ({
  get auth() {
    return current.auth;
  },
}));

const router = createTRPCRouter({
  viewer: publicProcedure.query(({ ctx }) => ctx.userId),
  mine: protectedProcedure.query(({ ctx }) => ctx.userId),
});
const createCaller = createCallerFactory(router);

async function callerFor(
  t: ReturnType<typeof createTestAuth>,
  browser: Browser,
) {
  current.auth = t.auth;
  return createCaller(await createTRPCContext({ headers: browser.headers() }));
}

async function signInWithoutSteam(t: ReturnType<typeof createTestAuth>) {
  const browser = createBrowser(t.auth);
  const user = await t.signInWithoutSteam(browser, {
    name: "longtime-player",
    email: "player@example.com",
    username: "longtime-player",
  });
  return { browser, user };
}

describe("Steam gate on tRPC procedures", () => {
  it("refuses a protected procedure with STEAM_REQUIRED for a session without Steam", async () => {
    const t = createTestAuth();
    const { browser } = await signInWithoutSteam(t);
    const caller = await callerFor(t, browser);

    const error = await caller.mine().catch((e: unknown) => e);

    expect(error).toBeInstanceOf(TRPCError);
    expect(error).toMatchObject({
      code: "FORBIDDEN",
      message: "STEAM_REQUIRED",
    });
  });

  it("lets a session without Steam use public procedures as a signed-out visitor", async () => {
    const t = createTestAuth();
    const { browser } = await signInWithoutSteam(t);
    const caller = await callerFor(t, browser);

    expect(await caller.viewer()).toBeNull();
  });

  it("lifts once Steam is linked", async () => {
    const t = createTestAuth();
    const { browser, user } = await signInWithoutSteam(t);
    const start = await browser.post("/steam/link", { callbackURL: "/" });
    const { url } = (await start.json()) as { url: string };
    await browser.get(t.steam.approve(url, "76561198000000001"));
    const caller = await callerFor(t, browser);

    expect(await caller.mine()).toBe(user.id);
    expect(await caller.viewer()).toBe(user.id);
  });

  it("lets a Steam user through", async () => {
    const t = createTestAuth();
    const browser = createBrowser(t.auth);
    await t.signInWithSteam(browser, "76561198000000001");
    const caller = await callerFor(t, browser);

    expect(await caller.mine()).toBe((await browser.session())?.user.id);
  });

  it("refuses a signed-out visitor with UNAUTHORIZED", async () => {
    const t = createTestAuth();
    const caller = await callerFor(t, createBrowser(t.auth));

    await expect(caller.mine()).rejects.toMatchObject({ code: "UNAUTHORIZED" });
    expect(await caller.viewer()).toBeNull();
  });
});
