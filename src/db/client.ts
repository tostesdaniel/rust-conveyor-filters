import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";

import * as schema from "./schema";

/**
 * Cache the database connection in development.
 */
const globalForDb = globalThis as unknown as {
  conn: Pool | undefined;
};

function createPool() {
  const pool = new Pool({
    connectionString: process.env.DATABASE_URL!,
    connectionTimeoutMillis: 10_000,
  });
  pool.on("connect", (client) => {
    client.once("error", (error) => {
      console.error("Database connection error:", error);
    });
    // A dropped connection can emit twice, and an unheard error ends the process.
    client.on("error", () => {});
  });
  // Already logged by the client's own listener.
  pool.on("error", () => {});
  return pool;
}

const conn = globalForDb.conn ?? createPool();

if (process.env.NODE_ENV !== "production") globalForDb.conn = conn;

export const db = drizzle({ client: conn, schema });
