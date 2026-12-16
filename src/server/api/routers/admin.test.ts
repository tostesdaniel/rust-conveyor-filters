import { randomUUID } from "node:crypto";
import type { HostConfig } from "@/auth/host";
import { createBrowser, createTestAuth } from "@/auth/testing";
import { dbTest, hasTestDatabase, type TestDb } from "@/db/testing";
import { createCallerFactory } from "@/server/api/trpc";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { eq } from "drizzle-orm";
import { describe, expect, it, vi } from "vitest";

import {
  account,
  adminAudit,
  filters,
  session,
  subscriptions,
  user,
  verification,
} from "@/db/schema";

import { adminRouter } from "./admin";

vi.mock("server-only", () => ({}));
vi.mock("@/server/users", () => ({ getCurrentSession: async () => null }));
const { updateUserCountChannel } = vi.hoisted(() => ({
  updateUserCountChannel: vi.fn(async () => {}),
}));
vi.mock("@/services/discord-bot", () => ({ updateUserCountChannel }));

const createCaller = createCallerFactory(adminRouter);

const ADMIN_ID = "admin-user";
const STEAM_ID = "76561198000000001";
const ADMIN_HOST: HostConfig = {
  kind: "admin",
  adminUserIds: [ADMIN_ID],
  access: { teamDomain: "team.cloudflareaccess.com", audience: "aud" },
  skipAccess: false,
};

function adminCaller(db: TestDb, userId: string | null = ADMIN_ID) {
  return createCaller({
    db,
    session: userId ? { userId, needsSteam: false } : null,
    userId,
    headers: new Headers(),
    host: ADMIN_HOST,
  });
}

async function insertUser(
  db: TestDb,
  overrides: Partial<typeof user.$inferInsert> = {},
) {
  const id = overrides.id ?? `user_${randomUUID()}`;
  const [row] = await db
    .insert(user)
    .values({
      id,
      name: "Rust Player",
      email: `${id}@example.com`,
      username: id.toLowerCase().replaceAll("_", "-"),
      ...overrides,
    })
    .returning();
  return row!;
}

function drizzleAdapterOn(db: TestDb) {
  return drizzleAdapter(db, {
    provider: "pg",
    schema: { user, session, account, verification },
  });
}

async function insertSession(db: TestDb, userId: string) {
  await db.insert(session).values({
    id: randomUUID(),
    token: randomUUID(),
    userId,
    expiresAt: new Date(Date.now() + 60 * 60 * 1000),
  });
}

async function auditRowsFor(db: TestDb, targetUserId: string) {
  return db
    .select()
    .from(adminAudit)
    .where(eq(adminAudit.targetUserId, targetUserId));
}

type Caller = ReturnType<typeof createCaller>;

const ADMIN_CALLS: [string, (caller: Caller) => Promise<unknown>][] = [
  ["setFlags", (c) => c.setFlags({ userId: "target", isAdFree: true })],
  ["banUser", (c) => c.banUser({ userId: "target", reason: "Spam" })],
  ["unbanUser", (c) => c.unbanUser({ userId: "target" })],
  ["revokeSessions", (c) => c.revokeSessions({ userId: "target" })],
  ["linkSteam", (c) => c.linkSteam({ userId: "target", steamId: STEAM_ID })],
  ["deleteUser", (c) => c.deleteUser({ userId: "target" })],
  ["searchUsers", (c) => c.searchUsers({ query: "player" })],
  ["getUser", (c) => c.getUser({ userId: "target" })],
];

describe("who may call admin procedures", () => {
  const unusedDb = {} as TestDb;

  it.each(ADMIN_CALLS)(
    "%s refuses a signed-in user who is not an admin",
    async (_name, call) => {
      const caller = createCaller({
        db: unusedDb,
        session: { userId: "someone-else", needsSteam: false },
        userId: "someone-else",
        headers: new Headers(),
        host: ADMIN_HOST,
      });
      await expect(call(caller)).rejects.toMatchObject({ code: "FORBIDDEN" });
    },
  );

  it.each(ADMIN_CALLS)(
    "%s refuses a signed-out visitor",
    async (_name, call) => {
      await expect(call(adminCaller(unusedDb, null))).rejects.toMatchObject({
        code: "FORBIDDEN",
      });
    },
  );

  it.each(ADMIN_CALLS)(
    "%s refuses on the public host, even for an admin ID",
    async (_name, call) => {
      const caller = createCaller({
        db: unusedDb,
        session: { userId: ADMIN_ID, needsSteam: false },
        userId: ADMIN_ID,
        headers: new Headers(),
        host: { kind: "public" },
      });
      await expect(call(caller)).rejects.toMatchObject({ code: "NOT_FOUND" });
    },
  );
});

describe.skipIf(!hasTestDatabase)("admin user tools", () => {
  dbTest("setting flags records the old and new values", async ({ db }) => {
    const target = await insertUser(db, { isAdFree: false });

    await adminCaller(db).setFlags({
      userId: target.id,
      isAdFree: true,
      verifiedType: "content_creator",
    });

    const rows = await auditRowsFor(db, target.id);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      adminUserId: ADMIN_ID,
      action: "set_flags",
      before: { isAdFree: false, verifiedType: null },
      after: { isAdFree: true, verifiedType: "content_creator" },
    });
    const [stored] = await db.select().from(user).where(eq(user.id, target.id));
    expect(stored).toMatchObject({
      isAdFree: true,
      verifiedType: "content_creator",
    });
  });

  dbTest(
    "a banned user can no longer sign in on the public site",
    async ({ db }) => {
      const t = createTestAuth({ database: drizzleAdapterOn(db) });
      const before = createBrowser(t.auth);
      await t.signInWithSteam(before, STEAM_ID);
      const userId = (await before.session())!.user.id;
      const expiresAt = new Date("2031-01-01T00:00:00.000Z");

      await adminCaller(db).banUser({ userId, reason: "Spam", expiresAt });

      const rows = await auditRowsFor(db, userId);
      expect(rows).toHaveLength(1);
      expect(rows[0]).toMatchObject({
        action: "ban",
        before: { banned: false, banReason: null, banExpires: null },
        after: {
          banned: true,
          banReason: "Spam",
          banExpires: expiresAt.toISOString(),
        },
      });
      const after = createBrowser(t.auth);
      const response = await t.signInWithSteam(after, STEAM_ID);
      expect(response.headers.get("location")).toContain("error=BANNED_USER");
      expect(await after.session()).toBeNull();
    },
  );

  dbTest("unbanning clears the ban", async ({ db }) => {
    const target = await insertUser(db, {
      banned: true,
      banReason: "Spam",
      banExpires: null,
    });

    await adminCaller(db).unbanUser({ userId: target.id });

    const rows = await auditRowsFor(db, target.id);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      action: "unban",
      before: { banned: true, banReason: "Spam", banExpires: null },
      after: { banned: false, banReason: null, banExpires: null },
    });
  });

  dbTest("revoking sessions ends every session", async ({ db }) => {
    const target = await insertUser(db);
    await insertSession(db, target.id);
    await insertSession(db, target.id);

    await adminCaller(db).revokeSessions({ userId: target.id });

    const rows = await auditRowsFor(db, target.id);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      action: "revoke_sessions",
      before: { sessions: 2 },
      after: { sessions: 0 },
    });
    const left = await db
      .select()
      .from(session)
      .where(eq(session.userId, target.id));
    expect(left).toEqual([]);
  });

  dbTest(
    "linking a Steam account lets its owner sign in with Steam",
    async ({ db }) => {
      const t = createTestAuth({ database: drizzleAdapterOn(db) });
      const target = await insertUser(db);

      await adminCaller(db).linkSteam({ userId: target.id, steamId: STEAM_ID });

      const rows = await auditRowsFor(db, target.id);
      expect(rows).toHaveLength(1);
      expect(rows[0]).toMatchObject({
        action: "link_steam",
        before: { steamId: null },
        after: { steamId: STEAM_ID },
      });
      const browser = createBrowser(t.auth);
      await t.signInWithSteam(browser, STEAM_ID);
      expect((await browser.session())?.user).toMatchObject({
        id: target.id,
        steamId: STEAM_ID,
      });
    },
  );

  dbTest(
    "search finds a user by Username, SteamID or email",
    async ({ db }) => {
      const target = await insertUser(db, {
        username: "conveyor-king",
        steamId: STEAM_ID,
        email: "king@example.com",
      });
      await insertUser(db);
      const caller = adminCaller(db);

      for (const query of ["conveyor-king", STEAM_ID, "KING@example.com"]) {
        const results = await caller.searchUsers({ query });
        expect(results.map((r) => r.id)).toEqual([target.id]);
      }
    },
  );

  dbTest(
    "the user page shows filters, sessions and audit history",
    async ({ db }) => {
      const target = await insertUser(db);
      await insertSession(db, target.id);
      await db.insert(filters).values([
        { name: "Sulfur", authorId: target.id, imagePath: "sulfur.png" },
        { name: "Metal", authorId: target.id, imagePath: "metal.png" },
      ]);
      const caller = adminCaller(db);
      await caller.setFlags({ userId: target.id, isLegacyDonator: true });

      const detail = await caller.getUser({ userId: target.id });

      expect(detail.user).toMatchObject({
        id: target.id,
        isLegacyDonator: true,
      });
      expect(detail.filterCount).toBe(2);
      expect(detail.sessions).toHaveLength(1);
      expect(detail.subscription).toBeNull();
      expect(detail.audit).toMatchObject([
        { action: "set_flags", after: { isLegacyDonator: true } },
      ]);
    },
  );

  dbTest("linking refuses a SteamID another user owns", async ({ db }) => {
    const t = createTestAuth({ database: drizzleAdapterOn(db) });
    await t.signInWithSteam(createBrowser(t.auth), STEAM_ID);
    const target = await insertUser(db);

    await expect(
      adminCaller(db).linkSteam({ userId: target.id, steamId: STEAM_ID }),
    ).rejects.toMatchObject({ code: "CONFLICT" });

    expect(await auditRowsFor(db, target.id)).toEqual([]);
    const [stored] = await db.select().from(user).where(eq(user.id, target.id));
    expect(stored!.steamId).toBeNull();
  });

  dbTest(
    "deleting a user removes them and what they own, and records it",
    async ({ db }) => {
      const target = await insertUser(db, { steamId: STEAM_ID });
      await insertSession(db, target.id);
      await db.insert(filters).values({
        name: "Sulfur",
        authorId: target.id,
        imagePath: "sulfur.png",
      });

      await adminCaller(db).deleteUser({ userId: target.id });

      const rows = await auditRowsFor(db, target.id);
      expect(rows).toHaveLength(1);
      expect(rows[0]).toMatchObject({
        adminUserId: ADMIN_ID,
        action: "delete_user",
        before: { username: target.username, steamId: STEAM_ID },
        after: {},
      });
      expect(
        await db.select().from(user).where(eq(user.id, target.id)),
      ).toEqual([]);
      expect(
        await db.select().from(filters).where(eq(filters.authorId, target.id)),
      ).toEqual([]);
      expect(
        await db.select().from(session).where(eq(session.userId, target.id)),
      ).toEqual([]);
      expect(updateUserCountChannel).toHaveBeenCalled();
    },
  );

  dbTest(
    "deleting refuses a user whose subscription is still paid for",
    async ({ db }) => {
      const target = await insertUser(db);
      await db.insert(filters).values({
        name: "Sulfur",
        authorId: target.id,
        imagePath: "sulfur.png",
      });
      await db.insert(subscriptions).values({
        paynowSubscriptionId: `sub_${randomUUID()}`,
        userId: target.id,
        paynowCustomerId: `cus_${randomUUID()}`,
        productId: "supporter",
        interval: "monthly",
        status: "active",
      });

      await expect(
        adminCaller(db).deleteUser({ userId: target.id }),
      ).rejects.toMatchObject({ code: "CONFLICT" });

      expect(await auditRowsFor(db, target.id)).toEqual([]);
      expect(
        await db.select().from(user).where(eq(user.id, target.id)),
      ).toHaveLength(1);
      expect(
        await db.select().from(filters).where(eq(filters.authorId, target.id)),
      ).toHaveLength(1);
    },
  );

  dbTest("an admin can't delete their own user", async ({ db }) => {
    await insertUser(db, { id: ADMIN_ID });

    await expect(
      adminCaller(db).deleteUser({ userId: ADMIN_ID }),
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });

    expect(
      await db.select().from(user).where(eq(user.id, ADMIN_ID)),
    ).toHaveLength(1);
  });
});
