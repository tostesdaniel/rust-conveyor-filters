export const TILE_W = 6;
export const TILE_H = 3;

export type Point = readonly [x: number, y: number];

/** Draws in tile coordinates around an origin, with heights in pixels. */
export interface Brush {
  ctx: CanvasRenderingContext2D;
  isNight: boolean;
  x: number;
  y: number;
}

const cache = new Map<string, string>();

export function tone(brush: Brush, color: string, light = 1): string {
  const key = `${color}${light}${brush.isNight}`;
  const known = cache.get(key);
  if (known) return known;
  const channel = (at: number) =>
    Math.min(255, parseInt(color.slice(at, at + 2), 16) * light);
  let [r, g, b] = [channel(1), channel(3), channel(5)];
  if (brush.isNight) {
    r = r * 0.42 + 6;
    g = g * 0.5 + 14;
    b = b * 0.56 + 34;
  }
  const result = `rgb(${Math.round(r)} ${Math.round(g)} ${Math.round(b)})`;
  cache.set(key, result);
  return result;
}

export function at(brush: Brush, x: number, y: number, z = 0): Point {
  return [brush.x + (x - y) * TILE_W, brush.y + (x + y) * TILE_H - z];
}

export function fill(brush: Brush, points: readonly Point[], color: string) {
  const { ctx } = brush;
  ctx.beginPath();
  points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  ctx.fill();
  ctx.stroke();
}

export function line(
  brush: Brush,
  points: readonly Point[],
  color: string,
  width = 1,
) {
  const { ctx } = brush;
  ctx.save();
  ctx.lineWidth = width;
  ctx.strokeStyle = color;
  ctx.beginPath();
  points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.stroke();
  ctx.restore();
}

/** Extrudes a convex footprint, given clockwise as seen on screen. */
export function prism(
  brush: Brush,
  footprint: readonly Point[],
  z0: number,
  z1: number,
  color: string,
  top = color,
) {
  footprint.forEach(([x1, y1], i) => {
    const [x2, y2] = footprint[(i + 1) % footprint.length];
    const nx = y2 - y1;
    const ny = x1 - x2;
    if (nx + ny <= 0) return;
    const light = 0.79 + (0.1 * (nx - ny)) / Math.hypot(nx, ny);
    fill(
      brush,
      [
        at(brush, x1, y1, z0),
        at(brush, x2, y2, z0),
        at(brush, x2, y2, z1),
        at(brush, x1, y1, z1),
      ],
      tone(brush, color, light),
    );
  });
  fill(
    brush,
    footprint.map(([x, y]) => at(brush, x, y, z1)),
    tone(brush, top),
  );
}

export function rect(x: number, y: number, w: number, d: number): Point[] {
  return [
    [x - w / 2, y - d / 2],
    [x + w / 2, y - d / 2],
    [x + w / 2, y + d / 2],
    [x - w / 2, y + d / 2],
  ];
}

export function box(
  brush: Brush,
  x: number,
  y: number,
  w: number,
  d: number,
  z0: number,
  z1: number,
  color: string,
  top = color,
) {
  prism(brush, rect(x, y, w, d), z0, z1, color, top);
}

export function disc(
  brush: Brush,
  [x, y]: Point,
  rx: number,
  ry: number,
  color: string,
  angle = 0,
) {
  const { ctx } = brush;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, angle, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
}

const WINDOW_DAY = "#3f5870";
const WINDOW_NIGHT = "rgb(255 214 120)";

export function windowColor(brush: Brush): string {
  return brush.isNight ? WINDOW_NIGHT : WINDOW_DAY;
}
