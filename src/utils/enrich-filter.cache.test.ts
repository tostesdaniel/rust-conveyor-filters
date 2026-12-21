import { beforeEach, describe, expect, it, vi } from "vitest";

import { BadgeType } from "@/types/badges";
import type { ConveyorFilter } from "@/types/filter";

import {
  enrichWithAuthor,
  forgetAuthor,
  getAuthorsByIds,
} from "./enrich-filter";

const { getUserList, getRedis } = vi.hoisted(() => ({
  getUserList: vi.fn(),
  getRedis: vi.fn(),
}));

vi.mock("@clerk/nextjs/server", () => ({
  clerkClient: async () => ({ users: { getUserList } }),
}));
vi.mock("@/lib/redis", () => ({ getRedis }));

const clerkUser = (id: string) => ({
  id,
  username: `name-${id}`,
  externalAccounts: [],
  publicMetadata: { isDonator: true },
  emailAddresses: [{ emailAddress: `${id}@example.com` }],
});

// Like Clerk, returns 10 users unless asked for more.
const answerLikeClerk = async ({
  userId,
  limit = 10,
}: {
  userId: string[];
  limit?: number;
}) => ({
  data: userId
    .filter((id) => !id.startsWith("deleted"))
    .slice(0, limit)
    .map(clerkUser),
});

function fakeRedis() {
  const store = new Map<string, string>();
  return {
    store,
    mGet: vi.fn(async (keys: string[]) =>
      keys.map((key) => store.get(key) ?? null),
    ),
    set: vi.fn(async (key: string, value: string, _options: unknown) => {
      store.set(key, value);
    }),
    del: vi.fn(async (key: string) => {
      store.delete(key);
    }),
  };
}

const ids = (count: number) => Array.from({ length: count }, (_, i) => `u${i}`);
const filtersBy = (authorIds: string[]) =>
  authorIds.map((authorId) => ({ authorId }) as ConveyorFilter);

let redis: ReturnType<typeof fakeRedis>;

beforeEach(() => {
  getUserList.mockReset().mockImplementation(answerLikeClerk);
  redis = fakeRedis();
  getRedis.mockReset().mockReturnValue(redis);
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("getAuthorsByIds", () => {
  it("resolves more than 10 authors", async () => {
    const result = await enrichWithAuthor(filtersBy(ids(25)));
    expect(result.map((f) => f.author)).toEqual(
      ids(25).map((i) => `name-${i}`),
    );
  });

  it("asks Clerk in chunks of 500", async () => {
    const authors = await getAuthorsByIds(ids(1201));
    expect(authors.size).toBe(1201);
    expect(getUserList.mock.calls.map(([args]) => args.limit)).toEqual([
      500, 500, 201,
    ]);
  });

  it("makes no Clerk call when warm, including for deleted users", async () => {
    await getAuthorsByIds(["a", "deleted-b"]);
    getUserList.mockClear();

    const authors = await getAuthorsByIds(["a", "deleted-b"]);

    expect(getUserList).not.toHaveBeenCalled();
    expect([...authors.keys()]).toEqual(["a"]);
  });

  it("asks Clerk only for the misses", async () => {
    await getAuthorsByIds(["a"]);
    getUserList.mockClear();

    const authors = await getAuthorsByIds(["a", "b", "b"]);

    expect(getUserList).toHaveBeenCalledExactlyOnceWith({
      userId: ["b"],
      limit: 1,
    });
    expect(authors.size).toBe(2);
  });

  it("caches only the display fields, with a TTL", async () => {
    await getAuthorsByIds(["a"]);
    expect(redis.set).toHaveBeenCalledWith(
      "author:v1:a",
      JSON.stringify({
        displayName: "name-a",
        username: "name-a",
        badges: [BadgeType.DONATOR],
      }),
      { expiration: { type: "EX", value: 300 } },
    );
  });

  it("works without Redis", async () => {
    getRedis.mockReturnValue(null);
    expect((await getAuthorsByIds(["a"])).get("a")?.username).toBe("name-a");
  });

  it("works when every Redis command fails", async () => {
    const down = () => Promise.reject(new Error("down"));
    redis.mGet.mockImplementation(down);
    redis.set.mockImplementation(down);
    redis.del.mockImplementation(down);

    expect((await getAuthorsByIds(["a"])).get("a")?.username).toBe("name-a");
    await expect(forgetAuthor("a")).resolves.toBeUndefined();
  });

  it("returns null authors on a Clerk failure and does not cache it", async () => {
    getUserList.mockRejectedValueOnce(new Error("clerk down"));

    const [failed] = await enrichWithAuthor(filtersBy(["a"]));
    expect(failed).toMatchObject({
      author: null,
      badges: [],
      creatorUsername: null,
    });
    expect(redis.store.size).toBe(0);

    const [retried] = await enrichWithAuthor(filtersBy(["a"]));
    expect(retried.author).toBe("name-a");
  });

  it("keeps cached authors when Clerk fails for the rest", async () => {
    await getAuthorsByIds(["a"]);
    getUserList.mockRejectedValue(new Error("clerk down"));

    const authors = await getAuthorsByIds(["a", "b"]);
    expect([...authors.keys()]).toEqual(["a"]);
  });

  it("asks again after forgetAuthor", async () => {
    await getAuthorsByIds(["a"]);
    await forgetAuthor("a");
    getUserList.mockClear();

    await getAuthorsByIds(["a"]);
    expect(getUserList).toHaveBeenCalledOnce();
  });
});
