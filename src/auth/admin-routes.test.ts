import { ADMIN_PATHS } from "@/auth/create-auth";
import {
  createAdminTestAuth,
  createBrowser,
  createTestAuth,
  type Browser,
} from "@/auth/testing";
import { describe, expect, it } from "vitest";

const STEAM_ID = "76561198000000001";
const ADMIN_STEAM_ID = "76561198000000009";

const DISABLED_ON_ADMIN_HOST = [
  "/admin/set-user-password",
  "/admin/create-user",
  "/admin/set-role",
  "/admin/impersonate-user",
  "/admin/stop-impersonating",
  "/admin/update-user",
];

async function callBoth(browser: Browser, path: string) {
  return [await browser.get(path), await browser.post(path, {})];
}

async function signedInUserId(browser: Browser) {
  const session = await browser.session();
  return session!.user.id;
}

describe("admin routes on the public host", () => {
  it.each(ADMIN_PATHS)(
    "%s is not served, even to a signed-in user",
    async (path) => {
      const t = createTestAuth();
      const browser = createBrowser(t.auth);
      await t.signInWithSteam(browser, STEAM_ID);

      for (const response of await callBoth(browser, path)) {
        expect(response.status).toBe(404);
      }
    },
  );

  it("refuses to sign in a banned user", async () => {
    const t = createTestAuth();
    await t.signInWithSteam(createBrowser(t.auth), STEAM_ID);
    const row = t.db.user.find((user) => user.steamId === STEAM_ID)!;
    row.banned = true;
    row.banReason = "Spam";

    const browser = createBrowser(t.auth);
    const response = await t.signInWithSteam(browser, STEAM_ID);

    expect(response.headers.get("location")).toContain("error=BANNED_USER");
    expect(await browser.session()).toBeNull();
  });
});

describe("admin routes on the admin host", () => {
  async function setup() {
    const t = createAdminTestAuth();
    const admin = createBrowser(t.auth);
    await t.signInWithSteam(admin, ADMIN_STEAM_ID, "/admin");
    t.promote(await signedInUserId(admin));
    const member = createBrowser(t.auth);
    await t.signInWithSteam(member, STEAM_ID);
    const memberId = await signedInUserId(member);
    return { t, admin, member, memberId };
  }

  it.each(DISABLED_ON_ADMIN_HOST)(
    "%s is not served, even to an admin",
    async (path) => {
      const { admin } = await setup();

      for (const response of await callBoth(admin, path)) {
        expect(response.status).toBe(404);
      }
      for (const response of await callBoth(admin, `${path}/`)) {
        expect(response.status).toBe(404);
      }
    },
  );

  type Call = (browser: Browser, memberId: string) => Promise<Response>;
  const keptRoutes: [string, Call][] = [
    ["listing users", (b) => b.get("/admin/list-users")],
    ["getting a user", (b, id) => b.get(`/admin/get-user?id=${id}`)],
    [
      "listing a user's sessions",
      (b, id) => b.post("/admin/list-user-sessions", { userId: id }),
    ],
    [
      "banning",
      (b, id) => b.post("/admin/ban-user", { userId: id, banReason: "Spam" }),
    ],
    ["unbanning", (b, id) => b.post("/admin/unban-user", { userId: id })],
    [
      "revoking sessions",
      (b, id) => b.post("/admin/revoke-user-sessions", { userId: id }),
    ],
    [
      "removing a user",
      (b, id) => b.post("/admin/remove-user", { userId: id }),
    ],
  ];

  it.each(keptRoutes)(
    "%s works for a user on the admin list",
    async (_, call) => {
      const { admin, memberId } = await setup();

      const response = await call(admin, memberId);

      expect(response.status).toBe(200);
    },
  );

  it.each(keptRoutes)(
    "%s is refused to a user not on the admin list",
    async (_, call) => {
      const { member, memberId } = await setup();

      const response = await call(member, memberId);

      expect(response.status).toBe(403);
    },
  );

  it.each(keptRoutes)("%s is refused when signed out", async (_, call) => {
    const { t, memberId } = await setup();

    const response = await call(createBrowser(t.auth), memberId);

    expect(response.status).toBe(401);
  });

  it("ignores an admin role stored on a user who is not on the list", async () => {
    const { t, member, memberId } = await setup();
    t.db.user.find((user) => user.id === memberId)!.role = "admin";

    const response = await member.get("/admin/list-users");

    expect(response.status).toBe(403);
  });

  it("a ban made on the admin host ends the user's sessions and blocks sign-in", async () => {
    const { t, admin, member, memberId } = await setup();

    await admin.post("/admin/ban-user", {
      userId: memberId,
      banReason: "Spam",
    });

    expect(await member.session()).toBeNull();
    const again = createBrowser(t.auth);
    const response = await t.signInWithSteam(again, STEAM_ID);
    expect(response.headers.get("location")).toContain("error=BANNED_USER");
  });

  it("gives admin sessions a short, fixed lifetime", async () => {
    const { t, admin } = await setup();
    const adminId = await signedInUserId(admin);

    const row = t.db.session.find((session) => session.userId === adminId)!;
    const lifetimeMs = new Date(row.expiresAt as Date).getTime() - Date.now();

    expect(lifetimeMs).toBeLessThanOrEqual(8 * 60 * 60 * 1000);
    expect(lifetimeMs).toBeGreaterThan(7 * 60 * 60 * 1000);
  });
});
