import { EventEmitter } from "node:events";
import { afterEach, describe, expect, it, vi } from "vitest";

import { db } from "./client";

describe("database pool", () => {
  afterEach(() => vi.restoreAllMocks());

  it("logs a dropped connection once instead of throwing", () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const client = new EventEmitter();
    const error = new Error("terminating connection");
    db.$client.emit("connect", client);

    expect(() => {
      client.emit("error", error);
      client.emit("error", new Error("Connection terminated unexpectedly"));
      db.$client.emit("error", error);
    }).not.toThrow();
    expect(log).toHaveBeenCalledExactlyOnceWith(expect.any(String), error);
  });

  it("gives up on a connection instead of waiting forever", () => {
    expect(db.$client.options.connectionTimeoutMillis).toBe(10_000);
  });
});
