import "server-only";

import { createClient } from "redis";

export type RedisClient = ReturnType<typeof createClient>;

let client: RedisClient | null = null;
let warnedMissingUrl = false;

/** Returns null when REDIS_URL is unset; callers must work without Redis. */
export function getRedis(): RedisClient | null {
  if (client) return client;

  const url = process.env.REDIS_URL;
  if (!url) {
    if (process.env.NODE_ENV === "production" && !warnedMissingUrl) {
      console.warn("[redis] REDIS_URL is not set, running without Redis");
      warnedMissingUrl = true;
    }
    return null;
  }

  client = createClient({
    url,
    // Reject commands while disconnected so callers fail fast instead of queueing.
    disableOfflineQueue: true,
    commandOptions: { timeout: 500 },
    socket: {
      connectTimeout: 2000,
      reconnectStrategy: (retries) => Math.min(retries * 200, 5000),
    },
  });
  client.on("error", (error) => console.error("[redis]", error));
  client.connect().catch((error) => console.error("[redis] connect", error));

  return client;
}
