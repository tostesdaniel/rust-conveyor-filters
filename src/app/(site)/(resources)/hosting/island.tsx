"use client";

import { useEffect, useRef } from "react";
import { useTheme } from "next-themes";

import { useMediaQuery } from "@/hooks/use-media-query";
import { cn } from "@/lib/utils";

import { drawPlayerBoat, drawRhib, drawRowboat } from "./island-boats";
import {
  at,
  box,
  disc,
  fill,
  line,
  prism,
  tone,
  windowColor,
  type Brush,
  type Point,
} from "./island-brush";
import { drawMonument, drawOilRig } from "./island-monuments";
import {
  buildIsland,
  islandRadius,
  TRACK_LEVEL,
  type Ground,
  type Island as IslandMap,
  type Tile,
  type TrackPoint,
} from "./island-terrain";
import type { MapSize } from "./server-sizing";

const GROUND: Record<Ground, readonly [string, string]> = {
  shallow: ["#9fdcea", "#9fdcea"],
  beach: ["#f6e6b8", "#f2dfab"],
  forest: ["#94c973", "#89bf69"],
  jungle: ["#4fa763", "#449a58"],
  desert: ["#efcf92", "#e9c582"],
  snow: ["#ffffff", "#f1f7fc"],
  rock: ["#a9b2bb", "#9ea8b2"],
  mesa: ["#e0a06a", "#d8945d"],
  summit: ["#ffffff", "#f1f7fc"],
  lake: ["#5fb4de", "#69bbe2"],
  pond: ["#3f9f97", "#48a89f"],
  oasis: ["#45c3d6", "#51cadb"],
  ice: ["#c4e5f5", "#d0ebf8"],
  concrete: ["#cfccc3", "#c8c5bc"],
  stone: ["#aeb48f", "#a5ab86"],
  gravel: ["#c0a985", "#b9a27e"],
};

/** Water and snow keep their own colours at night. */
const NIGHT_GROUND: Partial<Record<Ground, readonly [string, string]>> = {
  shallow: ["#17466b", "#17466b"],
  lake: ["#1f5f8f", "#246797"],
  pond: ["#1d5a66", "#22626e"],
  oasis: ["#22788f", "#278199"],
  ice: ["#7fa3c9", "#8aadd0"],
  snow: ["#c4d3ec", "#b9cae6"],
  summit: ["#d3dff3", "#c8d6ee"],
};

const BASES = [
  ["#d9954f", "#edb06c"],
  ["#c3bdb0", "#dcd7cb"],
  ["#c9583f", "#e27355"],
  ["#5f86ad", "#7ea5c9"],
] as const;

const LEVEL_H = 4;
const ORIGIN_Y = 0.5;
const GROW_MS = 450;
const FRAME_MS = 32;
/** Phones get a square view that the island fills from side to side. */
const PHONE_PIXELS = 1000;
const PHONE_MIN_RADIUS = 22;
const PHONE_UNITS_PER_RADIUS = 21.6;

const RHIB_LAP_MS = 24_000;
const TRAIN_SPEED = 9;
const TRAIN = ["#d2492f", "#6d8f62", "#6d8f62", "#c08a4a"];
const CAR_SPACING = 6.6;
/** Length of a train slice, in track points. */
const SLICE = 0.4;
const CAR_SLICES = 14;

/** Position in island radii, then phase. */
const WAVES = [
  [-10, 5, 0],
  [-5, 6.4, 2.1],
  [3, 7.4, 4.2],
  [9.5, 4, 1.2],
  [10, -4, 3.3],
  [-10, -4, 5.1],
] as const;

interface Cloud {
  /** Distance from the top of the drawing. */
  top: number;
  start: number;
  speed: number;
  blocks: readonly (readonly [x: number, y: number, size: number])[];
}

const CLOUDS: readonly Cloud[] = [
  {
    top: 52,
    start: 0.18,
    speed: 7,
    blocks: [
      [-2, 0, 3.4],
      [2, 0.6, 3.8],
      [0, 1.6, 4],
    ],
  },
  {
    top: 92,
    start: 0.8,
    speed: 10,
    blocks: [
      [-1, 0, 2.4],
      [1, 0.8, 2.8],
    ],
  },
];

interface Smoke {
  x: number;
  y: number;
  phase: number;
}

interface Scenery {
  smoke: Smoke[];
  flares: Point[];
  track: readonly TrackPoint[];
}

function drawTree(brush: Brush, tile: Tile) {
  const { x, y } = brush;
  const size = 0.8 + ((tile.roll * 37) % 1) * 0.5;
  const cone = (w: number, h: number, lift: number, color: string) => {
    const base = y - lift;
    fill(
      brush,
      [
        [x - w, base],
        [x, base + 1.4],
        [x, base - h],
      ],
      tone(brush, color, 0.78),
    );
    fill(
      brush,
      [
        [x + w, base],
        [x, base + 1.4],
        [x, base - h],
      ],
      tone(brush, color),
    );
  };

  if (tile.feature === "palm" || (tile.biome === "jungle" && size > 1.12)) {
    const top: Point = [x + 2, y - 12 * size];
    line(brush, [[x, y], top], tone(brush, "#8d6a44"), 1.4);
    for (const [dx, dy] of [
      [-6, 1],
      [-4, -3],
      [6, 1],
      [4, -3],
      [0, 3],
    ]) {
      line(
        brush,
        [
          top,
          [top[0] + dx * 0.6, top[1] + dy - 1.5],
          [top[0] + dx, top[1] + dy + 1],
        ],
        tone(brush, "#2f9150"),
        1.8,
      );
    }
    return;
  }
  if (tile.biome === "jungle") {
    disc(brush, [x, y - 5 * size], 5 * size, 5 * size, tone(brush, "#247546"));
    disc(
      brush,
      [x + 1.2, y - 6.6 * size],
      3.4 * size,
      3 * size,
      tone(brush, "#379457"),
    );
    return;
  }
  if (tile.biome === "desert") {
    const green = tone(brush, "#5f8f4e");
    line(
      brush,
      [
        [x, y],
        [x, y - 8 * size],
      ],
      green,
      2,
    );
    line(
      brush,
      [
        [x, y - 3],
        [x + 3, y - 3.4],
        [x + 3, y - 6.5],
      ],
      green,
      1.4,
    );
    line(
      brush,
      [
        [x, y - 4],
        [x - 3, y - 4.4],
        [x - 3, y - 7],
      ],
      green,
      1.4,
    );
    return;
  }
  if (tile.biome === "snow") {
    cone(3.6, 11 * size, 0, "#4f8577");
    cone(2.4, 6 * size, 6 * size, "#ecf4fa");
    return;
  }
  if (tile.roll < 0.12) {
    disc(
      brush,
      [x, y - 6 * size],
      4 * size,
      4.6 * size,
      tone(brush, "#5a9c4a"),
    );
    disc(
      brush,
      [x + 1.2, y - 7.5 * size],
      2.6 * size,
      2.8 * size,
      tone(brush, "#74b45c"),
    );
    return;
  }
  cone(3.8, 12 * size, 0, "#3f8a55");
}

function drawBase(brush: Brush, tile: Tile) {
  const { ctx, x, y } = brush;
  if (brush.isNight) {
    const light = ctx.createRadialGradient(x, y, 0, x, y, 20);
    light.addColorStop(0, "rgb(255 205 110 / 0.35)");
    light.addColorStop(1, "transparent");
    ctx.fillStyle = light;
    ctx.fillRect(x - 20, y - 20, 40, 40);
  }
  const [wall, roof] = BASES[Math.floor(tile.roll * 997) % BASES.length];
  box(brush, 0, 0, 1.2, 1.2, 0, 8, wall, roof);
  box(brush, -0.12, -0.12, 0.72, 0.72, 8, 13, wall, roof);
  ctx.fillStyle = windowColor(brush);
  ctx.fillRect(x + 2.4, y - 5, 2, 3);
  ctx.fillRect(x - 4.6, y - 5, 2, 3);
}

function trackPosition(track: readonly TrackPoint[], index: number): Point {
  const n = track.length;
  const wrapped = ((index % n) + n) % n;
  const i = Math.floor(wrapped);
  const t = wrapped - i;
  const [a, b] = [track[i], track[(i + 1) % n]];
  return [a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t];
}

function drawTrack(brush: Brush, track: readonly TrackPoint[], tile: Tile) {
  const z = TRACK_LEVEL * LEVEL_H;
  const isBridge = tile.level < TRACK_LEVEL;
  for (const i of tile.track ?? []) {
    const [x1, y1] = trackPosition(track, i - 0.6);
    const [x2, y2] = trackPosition(track, i + 0.6);
    const length = Math.hypot(x2 - x1, y2 - y1);
    const [sx, sy] = [((y1 - y2) / length) * 0.3, ((x2 - x1) / length) * 0.3];
    const { x, y } = track[i];
    if (isBridge) {
      line(
        brush,
        [at(brush, x1, y1, z - 1.5), at(brush, x2, y2, z - 1.5)],
        tone(brush, "#7b5b41"),
        4,
      );
      if (i % 3 === 0) {
        line(
          brush,
          [at(brush, x, y, z - 2), at(brush, x, y, tile.level * LEVEL_H)],
          tone(brush, "#7b5b41"),
          2,
        );
      }
    }
    line(
      brush,
      [
        at(brush, x - sx * 1.6, y - sy * 1.6, z),
        at(brush, x + sx * 1.6, y + sy * 1.6, z),
      ],
      tone(brush, "#6b4f3a"),
      1.3,
    );
    for (const side of [-1, 1]) {
      line(
        brush,
        [
          at(brush, x1 + sx * side, y1 + sy * side, z),
          at(brush, x2 + sx * side, y2 + sy * side, z),
        ],
        tone(brush, "#5d666e"),
        0.9,
      );
    }
  }
}

function drawTunnelMouth(brush: Brush, tile: Tile) {
  const floor = TRACK_LEVEL * LEVEL_H;
  const arch = (half: number, height: number) =>
    [
      [-half, 0],
      [half, 0],
      [half, height * 0.65],
      [half * 0.5, height],
      [-half * 0.5, height],
      [-half, height * 0.65],
    ].map(([offset, z]) =>
      tile.tunnelMouth === "right"
        ? at(brush, tile.x + 0.5, tile.y + offset, floor + z)
        : at(brush, tile.x + offset, tile.y + 0.5, floor + z),
    );
  fill(brush, arch(0.72, 17), tone(brush, "#857a70"));
  fill(brush, arch(0.54, 14), tone(brush, "#2b2f36"));
}

function drawGround(brush: Brush, tile: Tile, rise: number) {
  const nightPair = brush.isNight ? NIGHT_GROUND[tile.ground] : undefined;
  const pair = nightPair ?? GROUND[tile.ground];
  const color = pair[tile.roll > 0.5 ? 1 : 0];
  const isSnowy = tile.ground === "snow" || tile.ground === "summit";
  const snowSide = nightPair ? "#8ea3cb" : "#cfdded";
  box(
    nightPair ? { ...brush, isNight: false } : brush,
    tile.x,
    tile.y,
    1,
    1,
    0,
    tile.level * LEVEL_H * rise,
    isSnowy ? snowSide : color,
    color,
  );
}

function drawFeature(brush: Brush, tile: Tile) {
  if (tile.monument) drawMonument(brush, tile.monument);
  if (tile.feature === "base") drawBase(brush, tile);
  else if (tile.feature) drawTree(brush, tile);
}

function drawTerrain(brush: Brush, island: IslandMap, rise: number): Smoke[] {
  const smoke: Smoke[] = [];
  for (const tile of island.tiles) {
    drawGround(brush, tile, rise);
    const [x, y] = at(brush, tile.x, tile.y, tile.level * LEVEL_H * rise);
    if (tile.track) drawTrack(brush, island.track, tile);
    if (tile.tunnelMouth && rise === 1) drawTunnelMouth(brush, tile);
    drawFeature({ ...brush, x, y }, tile);
    if (tile.feature === "base" && smoke.length < 9) {
      smoke.push({ x: x + 1, y: y - 14, phase: (tile.roll * 991) % 1 });
    }
  }
  return smoke;
}

interface TrainSlice {
  car: number;
  isCab: boolean;
  index: number;
  depth: number;
}

function drawTrainSlice(
  brush: Brush,
  track: readonly TrackPoint[],
  { car, index, isCab }: TrainSlice,
) {
  const [x, y] = trackPosition(track, index);
  const [bx, by] = trackPosition(track, index - 0.5);
  const [fx, fy] = trackPosition(track, index + 0.5);
  const length = Math.hypot(fx - bx, fy - by);
  const [dx, dy] = [(fx - bx) / length, (fy - by) / length];
  const reach = (SLICE * length) / 2 + 0.04;
  const slab = (
    half: number,
    z0: number,
    z1: number,
    side: string,
    top: string,
  ) => {
    const z = TRACK_LEVEL * LEVEL_H;
    prism(
      brush,
      [
        [x - dx * reach + dy * half, y - dy * reach - dx * half],
        [x + dx * reach + dy * half, y + dy * reach - dx * half],
        [x + dx * reach - dy * half, y + dy * reach + dx * half],
        [x - dx * reach - dy * half, y - dy * reach + dx * half],
      ],
      z + z0,
      z + z1,
      side,
      top,
    );
  };
  slab(0.42, 1, 3, "#3c444c", "#3c444c");
  if (car > 0) {
    slab(0.45, 3, 9, TRAIN[car], "#b9a58c");
    return;
  }
  slab(0.45, 3, 7, TRAIN[0], "#e8745a");
  if (isCab) slab(0.45, 7, 11, "#efe9da", "#ffffff");
}

/** Draws the train on its own layer, then erases what stands in front of it. */
function drawTrain(layer: Brush, track: readonly TrackPoint[], time: number) {
  const n = track.length;
  const head = (time / 1000) * TRAIN_SPEED;
  const slices: TrainSlice[] = [];
  const cover = new Set<Tile>();
  TRAIN.forEach((_, car) => {
    for (let part = 0; part < CAR_SLICES; part++) {
      const index = head - car * CAR_SPACING - part * SLICE;
      const point = track[((Math.round(index) % n) + n) % n];
      if (point.isTunnel) continue;
      const [x, y] = trackPosition(track, index);
      const isCab = part >= CAR_SLICES * 0.6 && part < CAR_SLICES * 0.9;
      slices.push({ car, isCab, index, depth: x + y });
      for (const tile of point.cover) cover.add(tile);
    }
  });

  const { ctx } = layer;
  const steps = [
    ...slices.map((slice) => ({ depth: slice.depth, slice, tile: undefined })),
    ...Array.from(cover, (tile) => ({
      depth: tile.x + tile.y,
      slice: undefined,
      tile,
    })),
  ].sort((a, b) => a.depth - b.depth);
  for (const { slice, tile } of steps) {
    if (slice) {
      ctx.globalCompositeOperation = "source-over";
      drawTrainSlice(layer, track, slice);
      continue;
    }
    ctx.globalCompositeOperation = "destination-out";
    const solid = { ...layer, isNight: false };
    drawGround(solid, tile, 1);
    const [x, y] = at(solid, tile.x, tile.y, tile.level * LEVEL_H);
    drawFeature({ ...solid, x, y }, tile);
  }
  ctx.globalCompositeOperation = "source-over";
}

function drawWaves(brush: Brush, radius: number, time: number) {
  const { ctx } = brush;
  ctx.save();
  ctx.lineWidth = 1.5;
  ctx.lineCap = "round";
  ctx.strokeStyle = brush.isNight
    ? "rgb(140 190 230 / 0.4)"
    : "rgb(255 255 255 / 0.9)";
  for (const [dx, dy, phase] of WAVES) {
    const x = dx * radius;
    const y = dy * radius;
    ctx.globalAlpha = Math.max(0, Math.sin(time / 1400 + phase));
    ctx.beginPath();
    ctx.moveTo(x - 8, y);
    ctx.quadraticCurveTo(x - 4, y - 4, x, y);
    ctx.quadraticCurveTo(x + 4, y - 4, x + 8, y);
    ctx.stroke();
  }
  ctx.restore();
}

function drawSmoke(brush: Brush, smoke: readonly Smoke[], time: number) {
  const { ctx } = brush;
  ctx.save();
  ctx.fillStyle = tone(brush, "#ffffff");
  for (const { x, y, phase } of smoke) {
    for (let puff = 0; puff < 3; puff++) {
      const age = (time / 3600 + phase + puff / 3) % 1;
      ctx.globalAlpha = Math.sin(age * Math.PI) * 0.7;
      ctx.beginPath();
      ctx.arc(x + age * 8, y - age * 17, 1 + age * 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawFlares(brush: Brush, flares: readonly Point[], time: number) {
  flares.forEach(([x, y], i) => {
    const height =
      15 + Math.sin(time / 90 + i * 2) * 2 + Math.sin(time / 37) * 1.5;
    const lean = Math.sin(time / 260 + i) * 2 - 2;
    if (brush.isNight)
      disc(brush, [x, y - 5], 17, 17, "rgb(255 160 60 / 0.18)");
    fill(
      brush,
      [
        [x - 3.4, y - 3],
        [x, y],
        [x + 3.4, y - 3],
        [x + lean, y - height],
      ],
      "rgb(240 110 40)",
    );
    fill(
      brush,
      [
        [x - 1.8, y - 2.5],
        [x, y - 0.5],
        [x + 1.8, y - 2.5],
        [x + lean * 0.6, y - height * 0.6],
      ],
      "rgb(255 214 90)",
    );
  });
}

function drawClouds(brush: Brush, { width, height }: View, time: number) {
  const { ctx } = brush;
  const span = width - 120;
  ctx.save();
  for (const { top, start, speed, blocks } of CLOUDS) {
    const travelled = (start + (time / 1000) * (speed / span)) % 1;
    const cloud = {
      ...brush,
      x: (travelled - 0.5) * span,
      y: top - height * ORIGIN_Y,
    };
    ctx.globalAlpha = Math.min(1, Math.sin(travelled * Math.PI) * 3);
    for (const [x, y, size] of blocks) {
      box(cloud, x, y, size, size, 0, size * 2.4, "#eaf4fa", "#ffffff");
    }
  }
  ctx.restore();
}

function drawWake(brush: Brush, x: number, y: number) {
  const { ctx } = brush;
  ctx.save();
  ctx.lineCap = "round";
  const color = brush.isNight
    ? "rgb(140 190 230 / 0.4)"
    : "rgb(255 255 255 / 0.9)";
  for (const [dx, dy, length] of [
    [14, -14, 22],
    [22, -8, 17],
    [8, -15, 12],
  ]) {
    line(
      brush,
      [
        [x + dx, y + dy],
        [x + dx + length, y + dy - length / 2],
      ],
      color,
      1.6,
    );
  }
  ctx.restore();
}

function drawBoats(
  brush: Brush,
  radius: number,
  { width, height }: View,
  isQuiet: boolean,
  time: number,
) {
  const { ctx } = brush;
  const bob = (phase: number) => Math.sin(time / 900 + phase) * 1.3;
  drawRowboat(
    { ...brush, x: -width * 0.1, y: height * 0.41 + bob(0) },
    "down-right",
  );
  if (isQuiet) return;

  drawPlayerBoat(
    { ...brush, x: width / 2 - 62, y: height / 2 - 52 + bob(2) },
    "down-left",
  );
  const lap = (time / RHIB_LAP_MS + 0.35) % 1;
  const [x, y] = at(brush, radius * 1.22 + 2, radius * (-0.6 + lap * 1.7));
  ctx.save();
  ctx.globalAlpha = Math.min(1, Math.sin(lap * Math.PI) * 5);
  drawWake(brush, x, y);
  drawRhib({ ...brush, x, y: y + bob(4) * 0.6 }, "down-left");
  ctx.restore();
}

/** The visible part of the sea, in drawing units. */
interface View {
  width: number;
  height: number;
}

function resetView(ctx: CanvasRenderingContext2D, view: View) {
  const { width, height } = ctx.canvas;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, width, height);
  const scale = width / view.width;
  ctx.setTransform(scale, 0, 0, scale, width / 2, height * ORIGIN_Y);
  ctx.lineWidth = 0.6;
  ctx.lineJoin = "round";
}

export function Island({
  mapSize,
  players,
  seed,
  width,
  height,
  isQuiet = false,
  className,
}: {
  mapSize: MapSize;
  players: number;
  seed: number;
  width: number;
  height: number;
  /** Leaves out the oil rigs and most boats. */
  isQuiet?: boolean;
  className?: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const shown = useRef<{ radius: number; seed: number } | null>(null);
  const { resolvedTheme } = useTheme();
  const isPhone = useMediaQuery("(max-width: 639px)");

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    const still = document.createElement("canvas");
    const stillCtx = still.getContext("2d");
    const trainLayer = document.createElement("canvas");
    const trainCtx = trainLayer.getContext("2d");
    if (!canvas || !ctx || !stillCtx || !trainCtx) return;
    for (const surface of [canvas, still, trainLayer]) {
      surface.width = isPhone ? PHONE_PIXELS : width * 2;
      surface.height = isPhone ? PHONE_PIXELS : height * 2;
    }

    const isNight = resolvedTheme !== "light";
    const live: Brush = { ctx, isNight, x: 0, y: 0 };
    const trainBrush: Brush = { ctx: trainCtx, isNight, x: 0, y: 0 };
    const backdrop: Brush = { ctx: stillCtx, isNight, x: 0, y: 0 };
    const isReduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    const target = islandRadius(mapSize);
    const from = shown.current?.radius ?? target;
    const isNewMap = shown.current !== null && shown.current.seed !== seed;
    let scenery: Scenery = { smoke: [], flares: [], track: [] };
    let radius = from;
    let view: View = { width, height };
    let settled = false;

    const build = (progress: number) => {
      const eased = 1 - (1 - progress) ** 3;
      radius = from + (target - from) * eased;
      shown.current = { radius, seed };
      settled = progress === 1;
      if (isPhone) {
        const shownRadius = isQuiet
          ? radius
          : Math.max(radius, PHONE_MIN_RADIUS);
        const size = shownRadius * PHONE_UNITS_PER_RADIUS;
        view = { width: size, height: size };
      }
      const island = buildIsland(radius, players, seed);
      resetView(stillCtx, view);
      const flares: Point[] = [];
      if (!isQuiet) {
        const x = view.width / 2 - 66;
        const y = -view.height / 2 + (isPhone ? 96 : 138);
        flares.push(drawOilRig({ ...backdrop, x, y }, false));
      }
      const smoke = drawTerrain(backdrop, island, isNewMap ? eased : 1);
      if (!isQuiet) {
        const x = -view.width / 2 + 82;
        const y = view.height / 2 - 52;
        flares.push(drawOilRig({ ...backdrop, x, y }, true));
      }
      scenery = { smoke, flares, track: island.track };
    };

    const paint = (time: number) => {
      resetView(ctx, view);
      drawWaves(live, radius, time);
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.drawImage(still, 0, 0);
      if (settled) {
        resetView(trainCtx, view);
        drawTrain(trainBrush, scenery.track, time);
        ctx.drawImage(trainLayer, 0, 0);
      }
      ctx.restore();
      if (settled) {
        drawSmoke(live, scenery.smoke, time);
      }
      drawFlares(live, scenery.flares, time);
      drawBoats(live, radius, view, isQuiet, time);
      drawClouds(live, view, time);
    };

    build(isReduced || (from === target && !isNewMap) ? 1 : 0);
    paint(performance.now());
    if (isReduced) return;

    let frame = 0;
    let lastPaint = 0;
    const start = performance.now();
    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);
      if (settled && now - lastPaint < FRAME_MS) return;
      lastPaint = now;
      if (!settled) build(Math.min(1, Math.max(0, now - start) / GROW_MS));
      paint(now);
    };
    const observer = new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(frame);
      if (entry.isIntersecting) frame = requestAnimationFrame(tick);
    });
    observer.observe(canvas);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [mapSize, players, seed, width, height, isPhone, isQuiet, resolvedTheme]);

  return (
    <canvas
      ref={canvasRef}
      role='img'
      aria-label={`Drawing of a Rust map with bases for ${players} players, monuments, a railway and boats`}
      className={cn(
        "-mx-6 block aspect-square w-[calc(100%+3rem)] max-w-none sm:mx-0 sm:w-full",
        className,
      )}
    />
  );
}
