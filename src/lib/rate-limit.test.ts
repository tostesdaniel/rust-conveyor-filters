import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { checkRateLimit, durationToMs, type RateLimitSpec } from "./rate-limit";

vi.mock("server-only", () => ({}));

const exec = vi.fn();
const multi = { incr: vi.fn(), pExpire: vi.fn(), exec };
multi.incr.mockReturnValue(multi);
multi.pExpire.mockReturnValue(multi);

const getRedis = vi.fn();
vi.mock("@/lib/redis", () => ({ getRedis: () => getRedis() }));

const spec: RateLimitSpec = { prefix: "rl:test", tokens: 2, window: "1h" };

describe("durationToMs", () => {
  it("parses every unit with and without a space", () => {
    expect(durationToMs("250ms")).toBe(250);
    expect(durationToMs("30s")).toBe(30_000);
    expect(durationToMs("5m")).toBe(300_000);
    expect(durationToMs("1 h")).toBe(3_600_000);
    expect(durationToMs("1d")).toBe(86_400_000);
  });

  it("throws on malformed input", () => {
    expect(() => durationToMs("1w" as never)).toThrow();
  });
});

describe("checkRateLimit", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-09T10:30:00Z"));
    getRedis.mockReturnValue({ multi: () => multi });
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.clearAllMocks();
    multi.incr.mockReturnValue(multi);
    multi.pExpire.mockReturnValue(multi);
  });

  it("allows up to the token count and blocks after", async () => {
    exec.mockResolvedValueOnce([2, 1]);
    expect(await checkRateLimit(spec, "user")).toBe(true);
    exec.mockResolvedValueOnce([3, 0]);
    expect(await checkRateLimit(spec, "user")).toBe(false);
  });

  it("keys by prefix, identifier and window bucket with a window TTL", async () => {
    exec.mockResolvedValueOnce([1, 1]);
    await checkRateLimit(spec, "user");

    const bucket = Math.floor(Date.now() / 3_600_000);
    expect(multi.incr).toHaveBeenCalledWith(`rl:test:user:${bucket}`);
    expect(multi.pExpire).toHaveBeenCalledWith(
      `rl:test:user:${bucket}`,
      3_600_000,
      "NX",
    );
  });

  it("allows when Redis is not configured", async () => {
    getRedis.mockReturnValue(null);
    expect(await checkRateLimit(spec, "user")).toBe(true);
  });

  it("allows when Redis errors", async () => {
    exec.mockRejectedValueOnce(new Error("offline"));
    expect(await checkRateLimit(spec, "user")).toBe(true);
  });
});
