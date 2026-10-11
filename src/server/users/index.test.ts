import { getAuthorsByIds, getLinkedDiscordId } from "@/server/users";
import { clerkClient } from "@clerk/nextjs/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { BadgeType } from "@/types/badges";

vi.mock("server-only", () => ({}));
vi.mock("@clerk/nextjs/server", () => ({
  auth: vi.fn(),
  clerkClient: vi.fn(),
}));

type FakeUser = {
  id: string;
  username?: string | null;
  discord?: { username: string | null; providerUserId: string };
  publicMetadata?: UserPublicMetadata;
};

function clerkUser({
  id,
  username = null,
  discord,
  publicMetadata = {},
}: FakeUser) {
  return {
    id,
    username,
    publicMetadata,
    externalAccounts: discord
      ? [{ provider: "oauth_discord", ...discord }]
      : [],
  };
}

function fakeClerk(users: ReturnType<typeof clerkUser>[]) {
  const getUserList = vi.fn(
    async ({ userId, limit = 10 }: { userId: string[]; limit?: number }) => ({
      data: users.filter((u) => userId.includes(u.id)).slice(0, limit),
    }),
  );
  const getUser = vi.fn(async (id: string) => {
    const user = users.find((u) => u.id === id);
    if (!user) throw new Error("not found");
    return user;
  });
  vi.mocked(clerkClient).mockResolvedValue({
    users: { getUserList, getUser },
  } as never);
  return { getUserList };
}

describe("getAuthorsByIds", () => {
  beforeEach(() => vi.mocked(clerkClient).mockReset());

  it("uses the linked Discord username as the Display name", async () => {
    fakeClerk([
      clerkUser({
        id: "user_a",
        username: "alice",
        discord: { username: "alice_discord", providerUserId: "d1" },
      }),
    ]);

    const authors = await getAuthorsByIds(["user_a"]);

    expect(authors.get("user_a")).toMatchObject({
      username: "alice",
      displayName: "alice_discord",
    });
  });

  it("falls back to the Username without a linked Discord account", async () => {
    fakeClerk([clerkUser({ id: "user_b", username: "bob" })]);

    const authors = await getAuthorsByIds(["user_b"]);

    expect(authors.get("user_b")?.displayName).toBe("bob");
  });

  it("turns entitlement flags into badges", async () => {
    fakeClerk([
      clerkUser({
        id: "user_c",
        username: "carol",
        publicMetadata: { verifiedType: "official", isServerBooster: true },
      }),
    ]);

    const authors = await getAuthorsByIds(["user_c"]);

    expect(authors.get("user_c")?.badges).toEqual([
      BadgeType.OFFICIAL,
      BadgeType.SERVER_BOOSTER,
    ]);
  });

  it("finds every author on a page with more than ten authors", async () => {
    const users = Array.from({ length: 25 }, (_, i) =>
      clerkUser({ id: `user_${i}`, username: `name${i}` }),
    );
    fakeClerk(users);

    const authors = await getAuthorsByIds(users.map((u) => u.id));

    expect(authors.size).toBe(25);
  });
});

describe("getLinkedDiscordId", () => {
  beforeEach(() => vi.mocked(clerkClient).mockReset());

  it("returns the linked Discord account's ID", async () => {
    fakeClerk([
      clerkUser({
        id: "user_a",
        discord: { username: "a", providerUserId: "discord-1" },
      }),
    ]);

    expect(await getLinkedDiscordId("user_a")).toBe("discord-1");
  });

  it("returns null for a user with no linked Discord account", async () => {
    fakeClerk([clerkUser({ id: "user_b" })]);

    expect(await getLinkedDiscordId("user_b")).toBeNull();
  });

  it("returns null when the user can't be found", async () => {
    fakeClerk([]);

    expect(await getLinkedDiscordId("user_gone")).toBeNull();
  });
});
