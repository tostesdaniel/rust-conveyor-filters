import { describe, expect, it } from "vitest";

import { buildIsland, islandRadius, MAP_SEEDS } from "./island-terrain";
import { MAP_SIZES, PLAYER_RANGE } from "./server-sizing";

const bases = (radius: number, players: number, seed = 0) =>
  buildIsland(radius, players, seed).tiles.filter((t) => t.feature === "base")
    .length;

describe("buildIsland", () => {
  it("builds one base for every five players", () => {
    expect(bases(20, 75)).toBe(15);
  });

  it.each(MAP_SEEDS)("fits a full server on the smallest map %i", (seed) => {
    const smallest = islandRadius(MAP_SIZES[0].size);
    expect(bases(smallest, PLAYER_RANGE.max, seed)).toBe(PLAYER_RANGE.max / 5);
  });

  it("draws a different island for every seed", () => {
    const shapes = MAP_SEEDS.map(
      (seed) => buildIsland(16, 0, seed).tiles.length,
    );
    expect(new Set(shapes).size).toBe(MAP_SEEDS.length);
  });

  it.each(MAP_SEEDS)("has every biome on map %i", (seed) => {
    const biomes = buildIsland(20, 0, seed).tiles.map((t) => t.biome);
    expect(new Set(biomes).size).toBe(4);
  });

  it.each(MAP_SEEDS)("keeps the railway off monuments on map %i", (seed) => {
    const crossed = MAP_SIZES.flatMap(({ size }) =>
      buildIsland(islandRadius(size), 0, seed).tiles.filter(
        (t) => t.track && (t.ground === "concrete" || t.ground === "stone"),
      ),
    );
    expect(crossed).toEqual([]);
  });

  it("returns tiles from back to front", () => {
    const depths = buildIsland(16, 50, 0).tiles.map((t) => t.x + t.y);
    expect(depths).toEqual([...depths].sort((a, b) => a - b));
  });
});
