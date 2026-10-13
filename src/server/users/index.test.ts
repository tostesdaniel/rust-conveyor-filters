import type { UserRecord } from "@/data/users";
import {
  getAuthorsByIds,
  getDisplayName,
  getLinkedDiscordId,
  getUserByUsername,
} from "@/server/users";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { BadgeType } from "@/types/badges";

vi.mock("server-only", () => ({}));
vi.mock("@/auth/server", () => ({ auth: {} }));

const store = vi.hoisted(() => ({
  users: [] as UserRecord[],
  discord: new Map<string, string>(),
}));

vi.mock("@/data/users", () => ({
  findUsersByIds: async (ids: string[]) =>
    store.users.filter((user) => ids.includes(user.id)),
  findUserById: async (id: string) =>
    store.users.find((user) => user.id === id) ?? null,
  findUserByUsername: async (username: string) =>
    store.users.find((user) => user.username === username) ?? null,
  findLinkedDiscordId: async (userId: string) =>
    store.discord.get(userId) ?? null,
}));

function userRecord(overrides: Partial<UserRecord> & { id: string }) {
  return {
    username: null,
    name: "",
    image: null,
    createdAt: new Date("2025-01-01T00:00:00Z"),
    steamId: null,
    hasDiscord: false,
    isSubscriber: false,
    isDonator: false,
    isLegacyDonator: false,
    isServerBooster: false,
    isAdFree: false,
    verifiedType: null,
    ...overrides,
  } satisfies UserRecord;
}

beforeEach(() => {
  store.users = [];
  store.discord.clear();
});

describe("Display name", () => {
  it("is the Steam persona when Steam is linked, even with Discord linked too", async () => {
    store.users = [
      userRecord({
        id: "user_steam",
        username: "oven-lord",
        name: "OvenLord [EU]",
        steamId: "76561198000000001",
        hasDiscord: true,
      }),
    ];

    const authors = await getAuthorsByIds(["user_steam"]);

    expect(authors.get("user_steam")?.displayName).toBe("OvenLord [EU]");
  });

  it("is the Discord name without Steam", async () => {
    store.users = [
      userRecord({
        id: "user_discord",
        username: "alice",
        name: "alice_discord",
        hasDiscord: true,
      }),
    ];

    const authors = await getAuthorsByIds(["user_discord"]);

    expect(authors.get("user_discord")?.displayName).toBe("alice_discord");
  });

  it("is the Username without Steam or Discord", async () => {
    store.users = [userRecord({ id: "user_plain", username: "bob", name: "bob" })];

    const authors = await getAuthorsByIds(["user_plain"]);

    expect(authors.get("user_plain")?.displayName).toBe("bob");
  });

  it("is never the name a Google account left behind", async () => {
    store.users = [
      userRecord({ id: "user_google", username: "jane-plays", name: "Jane Doe" }),
    ];

    expect((await getAuthorsByIds(["user_google"])).get("user_google")).toMatchObject(
      { displayName: "jane-plays" },
    );
    expect(await getDisplayName("user_google")).toBe("jane-plays");
    expect(await getUserByUsername("jane-plays")).toMatchObject({
      displayName: "jane-plays",
    });
  });

  it("is shown on feedback posts, and null for a user that doesn't exist", async () => {
    store.users = [
      userRecord({
        id: "user_steam",
        username: "oven-lord",
        name: "OvenLord",
        steamId: "76561198000000001",
      }),
    ];

    expect(await getDisplayName("user_steam")).toBe("OvenLord");
    expect(await getDisplayName("user_gone")).toBeNull();
  });
});

describe("getAuthorsByIds", () => {
  it("turns entitlement columns into badges", async () => {
    store.users = [
      userRecord({
        id: "user_c",
        username: "carol",
        verifiedType: "official",
        isServerBooster: true,
        isLegacyDonator: true,
      }),
    ];

    const authors = await getAuthorsByIds(["user_c"]);

    expect(authors.get("user_c")?.badges).toEqual([
      BadgeType.OFFICIAL,
      BadgeType.DONATOR,
      BadgeType.SERVER_BOOSTER,
    ]);
  });

  it("shows the Supporter badge for a subscriber", async () => {
    store.users = [
      userRecord({ id: "user_s", username: "sub", isSubscriber: true }),
    ];

    const authors = await getAuthorsByIds(["user_s"]);

    expect(authors.get("user_s")?.badges).toEqual([BadgeType.SUPPORTER]);
  });

  it("leaves out authors that no longer exist", async () => {
    store.users = [userRecord({ id: "user_a", username: "alice" })];

    const authors = await getAuthorsByIds(["user_a", "user_deleted"]);

    expect([...authors.keys()]).toEqual(["user_a"]);
  });
});

describe("getUserByUsername", () => {
  it("finds a profile whatever the case of the URL", async () => {
    store.users = [
      userRecord({
        id: "user_a",
        username: "oven-lord",
        name: "OvenLord",
        steamId: "76561198000000001",
        image: "https://avatars.steamstatic.com/abc_full.jpg",
        verifiedType: "content_creator",
      }),
    ];

    expect(await getUserByUsername("Oven-Lord")).toEqual({
      id: "user_a",
      username: "oven-lord",
      displayName: "OvenLord",
      badges: [BadgeType.CONTENT_CREATOR],
      imageUrl: "https://avatars.steamstatic.com/abc_full.jpg",
      createdAt: new Date("2025-01-01T00:00:00Z"),
    });
  });

  it("returns null for an unknown Username", async () => {
    expect(await getUserByUsername("nobody")).toBeNull();
  });
});

describe("getLinkedDiscordId", () => {
  it("returns the linked Discord account's ID, or null", async () => {
    store.discord.set("user_a", "180000000000000001");

    expect(await getLinkedDiscordId("user_a")).toBe("180000000000000001");
    expect(await getLinkedDiscordId("user_b")).toBeNull();
  });
});
