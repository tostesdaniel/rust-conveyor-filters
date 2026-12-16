import { describe, expect, it, vi } from "vitest";

import {
  clerkInstanceOf,
  fetchClerkUserPages,
  type ClerkSourceOptions,
} from "./clerk-source";
import { clerkUser } from "./fixtures";

const users = (from: number, count: number) =>
  Array.from({ length: count }, (_, i) =>
    clerkUser({ id: `user_${from + i}` }),
  );

function source(fetchImpl: typeof fetch, overrides = {}): ClerkSourceOptions {
  return {
    secretKey: "sk_test_abc",
    fetch: fetchImpl,
    pageSize: 2,
    timeoutMs: 1000,
    maxAttempts: 3,
    sleep: vi.fn(async () => {}),
    ...overrides,
  };
}

async function collect(options: ClerkSourceOptions) {
  const pages = [];
  for await (const page of fetchClerkUserPages(options)) pages.push(page);
  return pages;
}

describe("clerkInstanceOf", () => {
  it("names the instance from the secret key prefix", () => {
    expect(clerkInstanceOf("sk_live_abc")).toBe("production");
    expect(clerkInstanceOf("sk_test_abc")).toBe("development");
    expect(() => clerkInstanceOf("not-a-key")).toThrow(/CLERK_SECRET_KEY/);
  });
});

describe("fetchClerkUserPages", () => {
  it("pages oldest first until a short page, with the key in the header only", async () => {
    const fetchImpl = vi
      .fn()
      .mockResolvedValueOnce(Response.json(users(0, 2)))
      .mockResolvedValueOnce(Response.json(users(2, 1)));

    const pages = await collect(source(fetchImpl));

    expect(pages.map((p) => [p.offset, p.records.map((r) => r.id)])).toEqual([
      [0, ["user_0", "user_1"]],
      [2, ["user_2"]],
    ]);
    const [url, init] = fetchImpl.mock.calls[0]!;
    expect(String(url)).toBe(
      "https://api.clerk.com/v1/users?limit=2&offset=0&order_by=%2Bcreated_at",
    );
    expect(String(url)).not.toContain("sk_test_abc");
    expect(new Headers(init.headers).get("authorization")).toBe(
      "Bearer sk_test_abc",
    );
  });

  it("waits out a rate limit for as long as Clerk asks, then retries", async () => {
    const fetchImpl = vi
      .fn()
      .mockResolvedValueOnce(
        new Response("", { status: 429, headers: { "retry-after": "7" } }),
      )
      .mockResolvedValueOnce(Response.json(users(0, 1)));
    const options = source(fetchImpl);

    const pages = await collect(options);

    expect(pages).toHaveLength(1);
    expect(options.sleep).toHaveBeenCalledWith(7000);
  });

  it("retries a timeout or server error and gives up after the last attempt", async () => {
    const fetchImpl = vi
      .fn()
      .mockRejectedValueOnce(new DOMException("timed out", "TimeoutError"))
      .mockResolvedValueOnce(new Response("", { status: 502 }))
      .mockResolvedValueOnce(new Response("", { status: 503 }));

    await expect(collect(source(fetchImpl))).rejects.toThrow(/503/);
    expect(fetchImpl).toHaveBeenCalledTimes(3);
  });

  it("stops at once on an auth error", async () => {
    const fetchImpl = vi
      .fn()
      .mockResolvedValue(new Response("", { status: 401 }));

    await expect(collect(source(fetchImpl))).rejects.toThrow(/401/);
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });
});
