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
import type { Monument } from "./island-terrain";

function lattice(
  brush: Brush,
  [x, y]: Point,
  height: number,
  bottom: number,
  top: number,
  color: string,
) {
  const c = tone(brush, color);
  const steps = Math.round(height / 8);
  const half = (i: number) => (bottom + ((top - bottom) * i) / steps) / 2;
  for (let i = 0; i < steps; i++) {
    const y1 = y - (height * i) / steps;
    const y2 = y - (height * (i + 1)) / steps;
    const [a, b] = [half(i), half(i + 1)];
    line(
      brush,
      [
        [x - a, y1],
        [x - b, y2],
        [x + b, y2],
        [x + a, y1],
      ],
      c,
      1.2,
    );
    line(
      brush,
      [
        [x - a, y1],
        [x + b, y2],
      ],
      c,
      0.7,
    );
    line(
      brush,
      [
        [x + a, y1],
        [x - b, y2],
      ],
      c,
      0.7,
    );
  }
}

function launchSite(brush: Brush) {
  box(brush, -1.7, -0.6, 2.6, 3.4, 0, 30, "#aab1b8", "#c6ccd1");
  box(brush, -1.7, -0.6, 1.4, 2, 30, 36, "#8e969e", "#b4bbc1");
  for (const z of [8, 15, 22]) {
    const [x1, y1] = at(brush, -0.4, 0.9, z);
    const [x2, y2] = at(brush, -0.4, -2, z);
    line(
      brush,
      [
        [x1, y1],
        [x2, y2],
      ],
      windowColor(brush),
      2,
    );
  }
  box(brush, 1.4, 0.4, 3, 3.4, 0, 3, "#b9b7ae", "#d3d1c8");
  const [tx, ty] = at(brush, 1, -0.7, 3);
  lattice(brush, [tx, ty], 52, 11, 11, "#d2492f");
  const [x, y] = at(brush, 1.7, 0.7, 3);
  for (const side of [-1, 1]) {
    fill(
      brush,
      [
        [x + side * 6 - 2, y],
        [x + side * 6 + 2, y],
        [x + side * 6 + 2, y - 24],
        [x + side * 6, y - 30],
        [x + side * 6 - 2, y - 24],
      ],
      tone(brush, "#d9dde1", side < 0 ? 0.8 : 0.95),
    );
  }
  fill(
    brush,
    [
      [x - 4, y + 1],
      [x + 4, y + 1],
      [x + 4, y - 42],
      [x, y - 54],
      [x - 4, y - 42],
    ],
    tone(brush, "#f3f4f5"),
  );
  fill(
    brush,
    [
      [x - 4, y + 1],
      [x - 1, y + 1],
      [x - 1, y - 51],
      [x - 4, y - 42],
    ],
    tone(brush, "#c5cbd1"),
  );
  for (const z of [10, 34]) {
    fill(
      brush,
      [
        [x - 4, y - z],
        [x + 4, y - z],
        [x + 4, y - z - 3],
        [x - 4, y - z - 3],
      ],
      tone(brush, "#3c444c"),
    );
  }
}

function dome(brush: Brush) {
  const legs: Point[] = [
    [-1.4, -1.4],
    [1.4, -1.4],
    [-1.4, 1.4],
    [1.4, 1.4],
  ];
  for (const [x, y] of legs) box(brush, x, y, 0.4, 0.4, 0, 16, "#8c5a44");
  const [x, y] = at(brush, 0, 0, 23);
  disc(brush, [x, y], 18, 18, tone(brush, "#b9562f"));
  disc(brush, [x + 3, y - 3], 14, 14, tone(brush, "#d2703f"));
  disc(brush, [x + 6, y - 6], 8, 8, tone(brush, "#e58a55"));
  const { ctx } = brush;
  ctx.save();
  ctx.strokeStyle = tone(brush, "#7d3a22");
  ctx.lineWidth = 1.2;
  for (const [dy, rx] of [
    [-10, 15],
    [0, 18],
    [9, 15.5],
  ]) {
    ctx.beginPath();
    ctx.ellipse(x, y + dy, rx, 4.5, 0, 0, Math.PI);
    ctx.stroke();
  }
  ctx.restore();
  disc(brush, [x, y - 17], 6, 2.4, tone(brush, "#8c4a30"));
  line(
    brush,
    [at(brush, 0, 2, 0), at(brush, 0, 1.6, 26)],
    tone(brush, "#f0d9b8"),
    1.6,
  );
}

function dish(brush: Brush, x: number, y: number, size: number) {
  const [bx, by] = at(brush, x, y);
  const red = tone(brush, "#c9452f");
  const hub: Point = [bx, by - 15 * size];
  for (const dx of [-7, 7, 0]) {
    line(brush, [[bx + dx * size, by + (dx ? 0 : 4 * size)], hub], red, 1.8);
  }
  const face: Point = [hub[0] + 3 * size, hub[1] - 7 * size];
  disc(
    brush,
    [face[0] - 1.5, face[1] + 1.5],
    15 * size,
    9.5 * size,
    tone(brush, "#9c3a2a"),
    0.75,
  );
  disc(brush, face, 15 * size, 9 * size, tone(brush, "#eceff1"), 0.75);
  disc(
    brush,
    [face[0] + size, face[1] - size],
    10 * size,
    5.5 * size,
    tone(brush, "#c8d0d6"),
    0.75,
  );
  line(brush, [face, [face[0] + 9 * size, face[1] - 10 * size]], red, 1.4);
}

function satelliteDish(brush: Brush) {
  box(brush, 1.4, 0.8, 1.3, 1.2, 0, 6, "#c8b18f", "#dbc8a8");
  dish(brush, 0.9, -1.5, 0.75);
  dish(brush, -0.7, 0.9, 1.15);
}

function ziggurat(brush: Brush) {
  const steps = [5, 3.9, 2.8, 1.8];
  steps.forEach((size, i) => {
    box(
      brush,
      0,
      0,
      size,
      size,
      i * 6,
      i * 6 + 6,
      "#b4b397",
      i % 2 ? "#8fae74" : "#a3b588",
    );
  });
  box(brush, 0, 0, 1.1, 1.1, 24, 30, "#c6c4a8", "#8fae74");
  fill(
    brush,
    [
      at(brush, -0.45, 2.7),
      at(brush, 0.45, 2.7),
      at(brush, 0.35, 0.6, 25),
      at(brush, -0.35, 0.6, 25),
    ],
    tone(brush, "#dcd9bf"),
  );
  for (let i = 1; i < 8; i++) {
    const t = i / 8;
    const y = 2.7 - t * 2.1;
    line(
      brush,
      [at(brush, -0.42, y, t * 25), at(brush, 0.42, y, t * 25)],
      tone(brush, "#9a987f"),
      0.8,
    );
  }
  const [x, y] = at(brush, 0.25, 0.56, 24);
  fill(
    brush,
    [
      [x - 4, y + 0.5],
      [x - 2, y + 1.4],
      [x - 2, y - 3],
      [x - 4, y - 4],
    ],
    tone(brush, "#3d4034"),
  );
}

function arcticBase(brush: Brush) {
  for (const [x, y, w, d] of [
    [-1.2, -1.1, 2.2, 1.5],
    [1.1, -0.9, 1.4, 2.2],
    [-0.5, 1.2, 3, 1.4],
  ]) {
    box(brush, x, y, w - 0.3, d - 0.3, 0, 3, "#59636d");
    box(brush, x, y, w, d, 3, 11, "#e0603f", "#f6f8fa");
    line(
      brush,
      [at(brush, x - w / 3, y + d / 2, 7), at(brush, x + w / 3, y + d / 2, 7)],
      windowColor(brush),
      2,
    );
  }
  const [x, y] = at(brush, 1.1, -0.9, 11);
  lattice(brush, [x, y], 20, 5, 1.5, "#8a949d");
}

function lighthouse(brush: Brush) {
  box(brush, 0, 0, 1.6, 1.6, 0, 3, "#a3a8ad", "#bfc4c8");
  const [x, y] = at(brush, 0, 0, 3);
  const bands = 6;
  const half = (i: number) => 6 - (i / bands) * 2.4;
  for (let i = 0; i < bands; i++) {
    const [y1, y2] = [y - i * 7, y - (i + 1) * 7];
    const color = i % 2 ? "#f5f3ee" : "#cf4632";
    const [a, b] = [half(i), half(i + 1)];
    fill(
      brush,
      [
        [x - a, y1],
        [x + a, y1],
        [x + b, y2],
        [x - b, y2],
      ],
      tone(brush, color),
    );
    fill(
      brush,
      [
        [x - a, y1],
        [x - a / 3, y1],
        [x - b / 3, y2],
        [x - b, y2],
      ],
      tone(brush, color, 0.8),
    );
  }
  const top = y - bands * 7;
  fill(
    brush,
    [
      [x - 5, top],
      [x + 5, top],
      [x + 5, top - 2],
      [x - 5, top - 2],
    ],
    tone(brush, "#3c444c"),
  );
  fill(
    brush,
    [
      [x - 3, top - 2],
      [x + 3, top - 2],
      [x + 3, top - 8],
      [x - 3, top - 8],
    ],
    "rgb(255 226 140)",
  );
  fill(
    brush,
    [
      [x - 4, top - 8],
      [x + 4, top - 8],
      [x, top - 13],
    ],
    tone(brush, "#cf4632"),
  );
}

const MONUMENTS: Record<Monument, { half: number; draw: (b: Brush) => void }> =
  {
    "launch-site": { half: 3, draw: launchSite },
    dome: { half: 2, draw: dome },
    "satellite-dish": { half: 2, draw: satelliteDish },
    ziggurat: { half: 2, draw: ziggurat },
    "arctic-base": { half: 2, draw: arcticBase },
    lighthouse: { half: 0, draw: lighthouse },
  };

/** The brush sits on the monument's front tile. */
export function drawMonument(brush: Brush, name: Monument) {
  const { half, draw } = MONUMENTS[name];
  const [x, y] = at(brush, -half, -half);
  draw({ ...brush, x, y });
}

/** Returns where the flare burns. */
export function drawOilRig(brush: Brush, isLarge: boolean): Point {
  const s = isLarge ? 3.4 : 2.3;
  const deck = isLarge ? 26 : 20;
  const steel = tone(brush, "#a8763c");
  const legs: Point[] = [
    [-s + 0.5, -s + 0.5],
    [s - 0.5, -s + 0.5],
    [-s + 0.5, s - 0.5],
    [s - 0.5, s - 0.5],
  ];
  const foam = brush.isNight
    ? "rgb(140 190 230 / 0.25)"
    : "rgb(255 255 255 / 0.7)";
  for (const leg of legs) disc(brush, at(brush, ...leg), 7, 3.5, foam);
  for (const [x, y] of legs) box(brush, x, y, 0.6, 0.6, 0, deck, "#d9a04a");
  const [left, front, right] = [legs[2], legs[3], legs[1]];
  for (const [a, b] of [
    [left, front],
    [front, right],
  ]) {
    line(brush, [at(brush, ...a, 3), at(brush, ...b, deck - 2)], steel, 1.4);
    line(brush, [at(brush, ...a, deck - 2), at(brush, ...b, 3)], steel, 1.4);
  }
  box(brush, 0, 0, s * 2, s * 2, deck, deck + 5, "#d28a35", "#b9b3a6");
  const base = at(brush, -s, -s * 0.3, deck + 5);
  const flare: Point = [
    base[0] - (isLarge ? 20 : 13),
    base[1] - (isLarge ? 22 : 16),
  ];
  line(brush, [base, flare], steel, 2);
  box(
    brush,
    -s * 0.4,
    -s * 0.4,
    s * 1.1,
    s * 1.1,
    deck + 5,
    deck + 16,
    "#8f9aa4",
    "#aeb8c0",
  );
  const [dx, dy] = at(brush, -s * 0.35, -s * 0.35, deck + 16);
  lattice(brush, [dx, dy], isLarge ? 44 : 30, 12, 3, "#c9452f");
  box(
    brush,
    s * 0.55,
    -s * 0.45,
    s * 0.7,
    s * 0.9,
    deck + 5,
    deck + 13,
    "#c9553a",
    "#e07452",
  );
  box(
    brush,
    -s * 0.5,
    s * 0.55,
    s * 0.9,
    s * 0.7,
    deck + 5,
    deck + 11,
    "#e9e6dc",
    "#f6f4ec",
  );
  line(
    brush,
    [
      at(brush, -s * 0.8, s * 0.89, deck + 8),
      at(brush, -s * 0.2, s * 0.89, deck + 8),
    ],
    windowColor(brush),
    1.8,
  );
  if (isLarge) {
    const pad: Point[] = Array.from({ length: 8 }, (_, i) => {
      const angle = ((i + 0.5) / 8) * Math.PI * 2;
      return [
        s * 0.95 + Math.cos(angle) * 1.7,
        s * 0.95 + Math.sin(angle) * 1.7,
      ];
    });
    prism(brush, pad, deck + 13, deck + 15, "#4b5a52", "#4f8a63");
    const [px, py] = at(brush, s * 0.95, s * 0.95, deck + 15);
    const { ctx } = brush;
    ctx.save();
    ctx.strokeStyle = tone(brush, "#f4f1e6");
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.ellipse(px, py, 9, 4.5, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    line(
      brush,
      [
        [px - 3, py - 1.5],
        [px - 3, py + 1.5],
      ],
      tone(brush, "#f4f1e6"),
      1.4,
    );
    line(
      brush,
      [
        [px + 3, py - 1.5],
        [px + 3, py + 1.5],
      ],
      tone(brush, "#f4f1e6"),
      1.4,
    );
    line(
      brush,
      [
        [px - 3, py],
        [px + 3, py],
      ],
      tone(brush, "#f4f1e6"),
      1.2,
    );
    const crane = at(brush, s * 0.8, -s * 0.8, deck + 13);
    line(
      brush,
      [crane, [crane[0], crane[1] - 14]],
      tone(brush, "#e0b13f"),
      2.4,
    );
    line(
      brush,
      [
        [crane[0] - 6, crane[1] - 12],
        [crane[0] + 24, crane[1] - 24],
      ],
      tone(brush, "#e0b13f"),
      2,
    );
  }
  return flare;
}
