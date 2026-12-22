import type { MapSize } from "./server-sizing";

export type Biome = "forest" | "jungle" | "desert" | "snow";

export type Ground =
  | Biome
  | "shallow"
  | "beach"
  | "rock"
  | "mesa"
  | "summit"
  | "lake"
  | "pond"
  | "oasis"
  | "ice"
  | "concrete"
  | "stone"
  | "gravel";

export type Monument =
  | "launch-site"
  | "dome"
  | "satellite-dish"
  | "ziggurat"
  | "arctic-base"
  | "lighthouse";

export interface Tile {
  x: number;
  y: number;
  level: number;
  ground: Ground;
  biome: Biome;
  feature?: "base" | "tree" | "palm";
  /** Drawn once every tile under the monument is down. */
  monument?: Monument;
  /** Side where the track comes out of this tile's tunnel. */
  tunnelMouth?: "left" | "right";
  /** Indexes into the island's track. */
  track?: number[];
  /** Stable random number from 0 to 1 for this tile. */
  roll: number;
}

export interface TrackPoint {
  x: number;
  y: number;
  isTunnel: boolean;
  /** Tiles in front that can hide a train here. */
  cover: Tile[];
}

export interface Island {
  tiles: Tile[];
  track: TrackPoint[];
}

/** Seeds whose island fits the drawing at every map size. */
export const MAP_SEEDS = [0, 14, 6, 3, 32, 44, 10, 47];

export const TRACK_LEVEL = 3;

const PLAYERS_PER_BASE = 5;
const TRACK_RADIUS = 0.76;
const TUNNEL_MIN_LEVEL = 9;
const SITE_LEVEL = 3;
const LAUNCH_SITE_MIN_RADIUS = 20;

const WATER: readonly Ground[] = ["shallow", "lake", "pond", "oasis", "ice"];
const BUILDABLE: readonly Ground[] = ["forest", "jungle", "desert", "snow"];

interface Spot {
  u: number;
  v: number;
}

interface Water extends Spot {
  ground: Ground;
  size: number;
}

interface Site {
  name: Monument;
  x: number;
  y: number;
  half: number;
  ground: Ground;
}

function hash(x: number, y: number): number {
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function noise(x: number, y: number): number {
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const fx = x - x0;
  const fy = y - y0;
  const u = fx * fx * (3 - 2 * fx);
  const v = fy * fy * (3 - 2 * fy);
  const top = hash(x0, y0) * (1 - u) + hash(x0 + 1, y0) * u;
  const bottom = hash(x0, y0 + 1) * (1 - u) + hash(x0 + 1, y0 + 1) * u;
  return top * (1 - v) + bottom * v;
}

function squareness(x: number, y: number, power: number): number {
  return (Math.abs(x) ** power + Math.abs(y) ** power) ** (1 / power);
}

function trackRadius(x: number, y: number, seed: number): number {
  const angle = Math.atan2(y, x);
  return (
    TRACK_RADIUS +
    Math.sin(angle * 2 + seed * 1.7) * 0.03 +
    Math.sin(angle * 3 + seed * 2.9) * 0.03
  );
}

export function islandRadius(mapSize: MapSize): number {
  return 8 + mapSize / 290;
}

function layoutFor(seed: number) {
  const side = hash(seed, 11) > 0.5 ? 1 : -1;
  const jitter = (n: number) => (hash(seed, n) - 0.5) * 0.2;
  const desert = { u: side * 0.68, v: 0.3 + jitter(1) };
  const jungle = { u: side * -0.62, v: 0.45 + jitter(2) };
  const biomes: (Spot & { biome: Biome })[] = [
    { biome: "snow", u: side * 0.15 + jitter(3), v: -0.8 },
    { biome: "desert", ...desert },
    { biome: "jungle", ...jungle },
    { biome: "forest", u: side * -0.55, v: -0.25 + jitter(4) },
    { biome: "forest", u: side * 0.04, v: 0.08 },
    { biome: "forest", u: side * 0.12, v: 0.85 },
  ];
  const lake = { u: side * -0.2, v: 0.14 + jitter(5) * 0.5 };
  const waters: Water[] = [
    { ...lake, ground: "lake", size: 0.13 },
    { u: desert.u, v: desert.v - 0.06, ground: "oasis", size: 0.1 },
    { u: side * -0.72, v: 0.2, ground: "pond", size: 0.075 },
    { u: side * -0.68, v: 0.55, ground: "pond", size: 0.06 },
    { u: side * -0.3, v: 0.72, ground: "pond", size: 0.07 },
    { u: side * -0.4, v: -0.68, ground: "ice", size: 0.1 },
  ];
  const peak = { u: side * -0.1 + jitter(6), v: -0.64 };
  return { side, biomes, waters, lake, peak };
}

/** Island tiles in back-to-front drawing order, plus the railway. */
export function buildIsland(
  radius: number,
  players: number,
  seed: number,
): Island {
  const { side, biomes, waters, lake, peak } = layoutFor(seed);
  const shift = seed * 31.7;
  const reach = Math.ceil(radius * 1.4) + 2;

  const inlandAt = (x: number, y: number) => {
    const nx = x / radius;
    const ny = y / radius;
    const coast =
      0.66 +
      noise(nx * 2.1 + 9 + shift, ny * 2.1 + 4) * 0.6 +
      noise(nx * 6 + 2 + shift, ny * 6 + 7) * 0.16;
    return (coast - squareness(nx, ny, 2.8)) * radius;
  };

  const site = (
    name: Monument,
    u: number,
    v: number,
    half: number,
    ground: Ground,
  ): Site => ({
    name,
    x: Math.round(((u + v) / Math.SQRT2) * radius),
    y: Math.round(((v - u) / Math.SQRT2) * radius),
    half,
    ground,
  });

  const jitter = (n: number) => (hash(seed, n) - 0.5) * 0.12;
  const sites: Site[] = [
    site("dome", side * 0.4 + jitter(21), 0.4 + jitter(22), 2, "concrete"),
    site(
      "satellite-dish",
      side * -0.5 + jitter(23),
      -0.14 + jitter(24),
      2,
      "concrete",
    ),
    site("ziggurat", side * -0.44 + jitter(25), 0.36 + jitter(26), 2, "stone"),
    site(
      "arctic-base",
      side * 0.36 + jitter(27),
      -0.42 + jitter(28),
      2,
      "concrete",
    ),
  ];
  if (radius >= LAUNCH_SITE_MIN_RADIUS) {
    sites.push(site("launch-site", side * 0.08, -0.13, 3, "concrete"));
  }
  const cape = { x: side, y: -side };
  let capeSteps = 0;
  while (inlandAt(cape.x * (capeSteps + 1), cape.y * (capeSteps + 1)) > 0.8) {
    capeSteps++;
  }
  sites.push({
    name: "lighthouse",
    x: cape.x * capeSteps,
    y: cape.y * capeSteps,
    half: 0,
    ground: "rock",
  });

  const tiles: Tile[] = [];
  const byPosition = new Map<string, Tile>();

  for (let depth = -2 * reach; depth <= 2 * reach; depth++) {
    for (
      let x = Math.max(-reach, depth - reach);
      x <= Math.min(reach, depth + reach);
      x++
    ) {
      const y = depth - x;
      const nx = x / radius;
      const ny = y / radius;
      const inland = inlandAt(x, y);
      const trackGap =
        Math.abs(squareness(nx, ny, 4) - trackRadius(nx, ny, seed)) * radius;
      if (inland < -1.6 && trackGap > 1) continue;

      const roll = hash(x + 71 + seed * 97, y + 13);
      const u = (nx - ny) / Math.SQRT2;
      const v = (nx + ny) / Math.SQRT2;
      const wobble = noise(x * 0.24 + shift, y * 0.24 + 80) - 0.5;
      const bu = u + wobble * 0.4;
      const bv = v + (noise(x * 0.24 + 40, y * 0.24 + shift) - 0.5) * 0.4;
      let biome: Biome = "forest";
      let nearest = Infinity;
      for (const spot of biomes) {
        const distance = Math.hypot(bu - spot.u, bv - spot.v);
        if (distance < nearest) {
          nearest = distance;
          biome = spot.biome;
        }
      }

      let level = 0;
      let ground: Ground = "shallow";
      let palms = false;

      if (inland > 0) {
        const hills = noise(x * 0.2 + 30 + shift, y * 0.2 + 12);
        const roughness = { forest: 3, jungle: 5, desert: 2, snow: 4 }[biome];
        const ridge =
          Math.hypot(u - peak.u, v - peak.v) -
          noise(nx * 7 + 1 + shift, ny * 7 + 3) * 0.2;
        const slope = Math.max(0, 1 - Math.max(0, ridge) / 0.36) ** 1.3;
        const isMesa =
          biome === "desert" && noise(x * 0.21 + shift, y * 0.21 + 60) > 0.6;
        level =
          1 +
          Math.min(1, inland / 2) +
          hills * roughness +
          (isMesa ? 5 : 0) +
          slope * (7 + radius * 0.5);
        level = Math.max(1, Math.round(Math.min(level, 1 + inland * 1.2)));

        ground = biome;
        if (level === 1 && inland < 2.5) ground = "beach";
        else if (isMesa && level > 4) ground = "mesa";
        else if (slope > 0.25 && level >= 12) ground = "summit";
        else if (slope > 0.1 && level >= 8) ground = "rock";

        for (const water of waters) {
          const edge = water.size * (0.75 + noise(x * 0.5, y * 0.5) * 0.5);
          const gap = (Math.hypot(u - water.u, v - water.v) - edge) * radius;
          if (gap < 0) {
            level = 1;
            ground = water.ground;
          } else if (gap < 6 && !WATER.includes(ground)) {
            level = Math.min(level, 2 + Math.floor(gap / 1.3));
            if (water.ground === "oasis" && gap < 2) {
              ground = "forest";
              palms = true;
            }
          }
        }

        const riverU = lake.u + Math.sin((v - lake.v) * 8 + seed) * 0.07;
        const riverGap = Math.abs(u - riverU) * radius;
        if (v > lake.v && !WATER.includes(ground)) {
          if (riverGap < 0.8) {
            level = 1;
            ground = "lake";
          } else if (riverGap < 5) {
            level = Math.min(level, 2 + Math.floor((riverGap - 0.8) / 1.3));
          }
        }
      }

      let monument: Monument | undefined;
      let nearSite = false;
      for (const s of sites) {
        const gap = Math.max(Math.abs(x - s.x), Math.abs(y - s.y)) - s.half;
        if (gap <= 0) {
          level = SITE_LEVEL;
          ground = s.ground;
          if (x === s.x + s.half && y === s.y + s.half) monument = s.name;
        } else if (gap <= 4 && level > SITE_LEVEL) {
          level = Math.min(level, SITE_LEVEL + gap - 1);
        }
        if (gap <= 1) nearSite = true;
      }

      const isTrackBed =
        trackGap < 1.1 &&
        level > 0 &&
        level < TUNNEL_MIN_LEVEL &&
        ground !== "concrete" &&
        ground !== "stone" &&
        !WATER.includes(ground);
      if (isTrackBed) {
        level = TRACK_LEVEL;
        ground = "gravel";
      }

      const tile: Tile = { x, y, level, ground, biome, roll, monument };
      const isOpen = BUILDABLE.includes(ground) && !nearSite && trackGap > 2.2;
      if (isOpen && palms) tile.feature = roll > 0.45 ? "palm" : undefined;
      else if (isOpen) {
        const woods = noise(x * 0.3 + 5 + shift, y * 0.3 + 50);
        const density = {
          forest: woods > 0.48 ? 0.6 : 0.08,
          jungle: 0.72,
          desert: 0.07,
          snow: woods > 0.5 ? 0.4 : 0.05,
        }[biome];
        if (roll < density) tile.feature = "tree";
      }
      tiles.push(tile);
      byPosition.set(`${x},${y}`, tile);
    }
  }

  const isPlot = (t: Tile) =>
    t.x % 2 === 0 &&
    t.y % 2 === 0 &&
    BUILDABLE.includes(t.ground) &&
    t.feature !== "palm" &&
    Math.abs(squareness(t.x, t.y, 4) - trackRadius(t.x, t.y, seed) * radius) >
      1.6 &&
    sites.every(
      (s) => Math.max(Math.abs(t.x - s.x), Math.abs(t.y - s.y)) > s.half + 1,
    );
  const plots = tiles
    .filter(isPlot)
    .sort((a, b) => hash(a.x, a.y + seed) - hash(b.x, b.y + seed))
    .slice(0, Math.round(players / PLAYERS_PER_BASE));
  for (const plot of plots) {
    plot.feature = "base";
    for (const [dx, dy] of [
      [1, 0],
      [0, 1],
      [1, 1],
    ]) {
      const front = byPosition.get(`${plot.x + dx},${plot.y + dy}`);
      if (front?.feature === "tree") front.feature = undefined;
    }
  }

  const track = layTrack(radius, seed, byPosition, sites);
  return { tiles, track };
}

/** How many tiles ahead of the track a mountain or monument can hide it. */
const COVER_DEPTH = 18;

function layTrack(
  radius: number,
  seed: number,
  byPosition: Map<string, Tile>,
  sites: readonly Site[],
): TrackPoint[] {
  const count = Math.round(radius * TRACK_RADIUS * 14);
  const tileAt = (x: number, y: number) =>
    byPosition.get(`${Math.round(x)},${Math.round(y)}`);
  const track: TrackPoint[] = [];

  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2;
    const scale =
      (radius * trackRadius(Math.cos(angle), Math.sin(angle), seed)) /
      squareness(Math.cos(angle), Math.sin(angle), 4);
    const x = Math.cos(angle) * scale;
    const y = Math.sin(angle) * scale;
    const tile = tileAt(x, y);
    const isTunnel = !tile || tile.level > TRACK_LEVEL;
    if (tile && !isTunnel) (tile.track ??= []).push(i);

    const cover: Tile[] = [];
    for (let k = 0; k <= COVER_DEPTH; k++) {
      for (const [dx, dy] of [
        [k, k],
        [k + 1, k],
        [k, k + 1],
        [k + 2, k],
        [k, k + 2],
      ]) {
        const front = tileAt(x + dx, y + dy);
        if (!front) continue;
        const height =
          (front.level - TRACK_LEVEL) * 4 + (front.feature ? 18 : 0);
        if (height > 0 && height + 6 > (dx + dy) * 3) cover.push(front);
      }
    }
    for (const site of sites) {
      const front = byPosition.get(
        `${site.x + site.half},${site.y + site.half}`,
      );
      const across = Math.abs(x - y - (site.x - site.y));
      const ahead = site.x + site.y - x - y;
      if (front && across < 7 && ahead > 0 && ahead < 26) cover.push(front);
    }
    track.push({ x, y, isTunnel, cover });
  }

  track.forEach((point, i) => {
    if (!point.isTunnel) return;
    for (const next of [track.at(i - 1), track[(i + 1) % count]]) {
      const inside = tileAt(point.x, point.y);
      const outside = next && tileAt(next.x, next.y);
      if (!inside || !outside || next.isTunnel) continue;
      if (outside.x > inside.x) inside.tunnelMouth = "right";
      else if (outside.y > inside.y) inside.tunnelMouth = "left";
    }
  });
  return track;
}
