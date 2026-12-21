import { describe, expect, it } from "vitest";

import { ALLOW_ANY_DATABASE_FLAG, assertSeedableDatabase } from "./seed-guard";

const url = (address: string, query = "") =>
  `postgresql://postgres:secret@${address}/postgres${query}`;

describe("assertSeedableDatabase", () => {
  it.each(["localhost:5433", "127.0.0.1:5433", "[::1]:5433", "db:5432", "db"])(
    "allows %s",
    (address) => {
      expect(() => assertSeedableDatabase(url(address), [])).not.toThrow();
    },
  );

  it.each([
    url("localhost:15432"),
    url("127.0.0.1:5432"),
    url("localhost"),
    url("db:5433"),
    url("db.example.com:5433"),
    url("localhost:5433", "?host=db.example.com"),
    url("localhost:5433", "?port=15432"),
  ])("refuses %s", (connectionString) => {
    expect(() => assertSeedableDatabase(connectionString, [])).toThrow(
      /Refusing to wipe/,
    );
  });

  it("allows any database with the flag", () => {
    expect(() =>
      assertSeedableDatabase(url("db.example.com:5432"), [
        ALLOW_ANY_DATABASE_FLAG,
      ]),
    ).not.toThrow();
  });

  it("keeps the password out of the error", () => {
    expect(() =>
      assertSeedableDatabase(url("localhost:15432"), []),
    ).not.toThrow(/secret/);
  });
});
