import "server-only";

import { getRedis } from "@/lib/redis";

type Unit = "ms" | "s" | "m" | "h" | "d";
export type Duration = `${number}${Unit}` | `${number} ${Unit}`;

export type RateLimitSpec = {
  prefix: string;
  tokens: number;
  window: Duration;
};

const UNIT_MS: Record<Unit, number> = {
  ms: 1,
  s: 1000,
  m: 60_000,
  h: 3_600_000,
  d: 86_400_000,
};

export function durationToMs(duration: Duration): number {
  const match = /^(\d+)\s?(ms|s|m|h|d)$/.exec(duration);
  if (!match) throw new Error(`Invalid duration: ${duration}`);
  return Number(match[1]) * UNIT_MS[match[2] as Unit];
}

/** Fixed-window limit. Allows the request when Redis is missing or failing. */
export async function checkRateLimit(
  spec: RateLimitSpec,
  identifier: string,
): Promise<boolean> {
  const redis = getRedis();
  if (!redis) return true;

  const windowMs = durationToMs(spec.window);
  const bucket = Math.floor(Date.now() / windowMs);
  const key = `${spec.prefix}:${identifier}:${bucket}`;

  try {
    const [count] = await redis
      .multi()
      .incr(key)
      .pExpire(key, windowMs, "NX")
      .exec();
    return Number(count) <= spec.tokens;
  } catch (error) {
    console.error(`[rate-limit] ${spec.prefix} check failed, allowing`, error);
    return true;
  }
}
