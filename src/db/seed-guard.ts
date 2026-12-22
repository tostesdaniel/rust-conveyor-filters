import { Client } from "pg";

export const ALLOW_ANY_DATABASE_FLAG = "--allow-any-database";

const LOCAL_DATABASES = [
  "localhost:5433",
  "127.0.0.1:5433",
  "::1:5433",
  "db:5432",
];

export function assertSeedableDatabase(
  connectionString: string,
  args: string[],
) {
  if (args.includes(ALLOW_ANY_DATABASE_FLAG)) return;

  // pg lets ?host= and ?port= override the URL, so ask it where it would connect.
  const { host, port } = new Client({ connectionString });
  if (LOCAL_DATABASES.includes(`${host.replace(/^\[|\]$/g, "")}:${port}`)) {
    return;
  }

  throw new Error(
    `Refusing to wipe the database at ${host}:${port}. Seeding truncates every table. ` +
      `If that is what you want, run: bun run db:seed ${ALLOW_ANY_DATABASE_FLAG}`,
  );
}
