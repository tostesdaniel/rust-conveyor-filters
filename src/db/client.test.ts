import { afterEach, describe, expect, it, vi } from "vitest";

import { db } from "./client";

describe("database pool", () => {
  afterEach(() => vi.restoreAllMocks());

  it("logs an idle connection error instead of throwing", () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const error = new Error("Connection terminated unexpectedly");

    expect(() => db.$client.emit("error", error)).not.toThrow();
    expect(log).toHaveBeenCalledWith(expect.any(String), error);
  });

  it("gives up on a connection instead of waiting forever", () => {
    expect(db.$client.options.connectionTimeoutMillis).toBe(10_000);
  });
});
