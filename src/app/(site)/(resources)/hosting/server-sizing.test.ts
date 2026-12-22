import { describe, expect, it } from "vitest";

import {
  formatUsd,
  MAP_SIZES,
  PINE_PACKAGES,
  PLAYER_RANGE,
  sizeServer,
  TARGET_FILL,
} from "./server-sizing";

describe("sizeServer", () => {
  it("adds up map, player and plugin RAM", () => {
    const { usage, usedMb } = sizeServer({
      players: 75,
      mapSize: 4500,
      plugins: 20,
    });
    expect(usage).toEqual({ map: 6000, players: 1125, plugins: 500 });
    expect(usedMb).toBe(7625);
  });

  it("picks the smallest options that leave a fifth of the RAM free", () => {
    const server = sizeServer({ players: 75, mapSize: 4500, plugins: 20 });
    expect(server.slots.slots).toBe(75);
    expect(server.ram.gb).toBe(10);
    expect(server.cpu.percent).toBe(200);
    expect(formatUsd(server.totalCents)).toBe("$25.99");
  });

  it("moves to the next slot tier one step past a tier", () => {
    const needs = { mapSize: 3000, plugins: 0 } as const;
    expect(sizeServer({ ...needs, players: 50 }).slots.slots).toBe(50);
    expect(sizeServer({ ...needs, players: 55 }).slots.slots).toBe(75);
  });

  it("keeps the free share at the largest settings on offer", () => {
    const { usedMb, ram } = sizeServer({
      players: PLAYER_RANGE.max,
      plugins: 80,
      mapSize: MAP_SIZES[MAP_SIZES.length - 1].size,
    });
    expect(usedMb).toBeLessThanOrEqual(ram.gb * 1000 * TARGET_FILL);
  });
});

describe("PINE_PACKAGES", () => {
  it("matches the package prices Pine lists", () => {
    expect(PINE_PACKAGES.map((p) => formatUsd(p.totalCents))).toEqual([
      "$14.99",
      "$29.99",
      "$38.99",
    ]);
  });
});
