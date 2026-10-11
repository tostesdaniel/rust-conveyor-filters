import path from "node:path";
import { TransactionRollbackError } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Client, Pool } from "pg";
import { afterAll, test } from "vitest";

import * as schema from "./schema";
import type { Database } from "./types";

export type TestDb = Database;

const DEFAULT_TEST_DATABASE_URL =
  "postgresql://postgres:rcfisawesome@localhost:5433/rcf_test";
const MIGRATION_LOCK_KEY = 7_106_318_545;
const CONNECT_TIMEOUT_MS = 2_000;

const url = process.env.TEST_DATABASE_URL || DEFAULT_TEST_DATABASE_URL;

async function openTestDatabase() {
  try {
    await createDatabaseIfMissing(url);
    const pool = new Pool({
      connectionString: url,
      connectionTimeoutMillis: CONNECT_TIMEOUT_MS,
    });
    afterAll(() => pool.end());
    const db = drizzle({ client: pool, schema });
    await migrateOnce(pool);
    return db;
  } catch (error) {
    console.warn(
      `Skipping database tests, ${redact(url)} is not reachable: ${(error as Error).message}`,
    );
    return null;
  }
}

async function createDatabaseIfMissing(databaseUrl: string) {
  const target = new URL(databaseUrl);
  const name = decodeURIComponent(target.pathname.slice(1));
  const server = new URL(databaseUrl);
  server.pathname = "/postgres";
  const client = new Client({
    connectionString: server.toString(),
    connectionTimeoutMillis: CONNECT_TIMEOUT_MS,
  });
  await client.connect();
  try {
    const { rowCount } = await client.query(
      "select 1 from pg_database where datname = $1",
      [name],
    );
    if (rowCount) return;
    await client
      .query(`create database "${name.replaceAll('"', '""')}"`)
      .catch((error: { code?: string }) => {
        // Another test file created it first.
        if (error.code !== "42P04") throw error;
      });
  } finally {
    await client.end();
  }
}

async function migrateOnce(pool: Pool) {
  const client = await pool.connect();
  try {
    await client.query("select pg_advisory_lock($1)", [MIGRATION_LOCK_KEY]);
    await migrate(drizzle({ client }), {
      migrationsFolder: path.join(process.cwd(), "src/db/migrations"),
    });
  } finally {
    await client
      .query("select pg_advisory_unlock($1)", [MIGRATION_LOCK_KEY])
      .catch(() => {});
    client.release();
  }
}

function redact(databaseUrl: string) {
  const parsed = new URL(databaseUrl);
  parsed.password = "";
  return parsed.toString();
}

const rootDb = await openTestDatabase();

/** False when local Postgres is down; wrap database tests in `describe.skipIf(!hasTestDatabase)`. */
export const hasTestDatabase = rootDb !== null;

/** A test whose `db` is a transaction that is rolled back when the test ends. */
export const dbTest = test.extend<{ db: TestDb }>({
  db: async ({}, use) => {
    if (!rootDb) throw new Error("No test database");
    await rootDb
      .transaction(async (tx) => {
        await use(tx);
        tx.rollback();
      })
      .catch((error) => {
        if (!(error instanceof TransactionRollbackError)) throw error;
      });
  },
});
