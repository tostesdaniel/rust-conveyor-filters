import {
  at,
  fill,
  line,
  prism,
  tone,
  windowColor,
  type Brush,
  type Point,
} from "./island-brush";

type Heading = "down-left" | "down-right";

/** Boats are drawn bow first: `ahead` runs along the hull, `across` over it. */
function helm(brush: Brush, heading: Heading, scale: number) {
  const place = (ahead: number, across: number): Point =>
    heading === "down-left"
      ? [-across * scale, ahead * scale]
      : [ahead * scale, across * scale];
  const slab = (
    outline: readonly Point[],
    z0: number,
    z1: number,
    color: string,
    top = color,
  ) =>
    prism(
      brush,
      outline.map(([a, b]) => place(a, b)),
      z0,
      z1,
      color,
      top,
    );
  const block = (
    a: number,
    b: number,
    length: number,
    beam: number,
    z0: number,
    z1: number,
    color: string,
    top = color,
  ) =>
    slab(
      [
        [a - length / 2, b - beam / 2],
        [a + length / 2, b - beam / 2],
        [a + length / 2, b + beam / 2],
        [a - length / 2, b + beam / 2],
      ],
      z0,
      z1,
      color,
      top,
    );
  const point = (a: number, b: number, z: number) =>
    at(brush, ...place(a, b), z);
  return { slab, block, point };
}

function hull(stern: number, bow: number, beam: number): Point[] {
  const half = beam / 2;
  const shoulder = stern + (bow - stern) * 0.62;
  return [
    [stern, -half * 0.86],
    [shoulder, -half],
    [bow - (bow - shoulder) * 0.35, -half * 0.55],
    [bow, 0],
    [bow - (bow - shoulder) * 0.35, half * 0.55],
    [shoulder, half],
    [stern, half * 0.86],
  ];
}

export function drawRowboat(brush: Brush, heading: Heading) {
  const { slab, block } = helm(brush, heading, 1.05);
  slab(hull(-2, 2.5, 1.9), 0, 2, "#b5503f");
  slab(hull(-2.05, 2.6, 2.05), 2, 6, "#6c94a6", "#8fb3c1");
  slab(hull(-1.75, 2.1, 1.5), 6, 6, "#7b4a35");
  block(-0.9, 0, 0.45, 1.5, 6, 6.8, "#c9a47c");
  block(0.5, 0, 0.45, 1.5, 6, 6.8, "#c9a47c");
  block(1.65, 0, 0.7, 0.8, 6, 6.8, "#a9c3cc");
  block(-2.3, 0, 0.5, 0.6, 1, 10, "#e9ecee", "#ffffff");
}

export function drawRhib(brush: Brush, heading: Heading) {
  const { slab, block, point } = helm(brush, heading, 1.15);
  slab(hull(-2.8, 3.3, 2.3), 0, 6, "#4a5257", "#69737a");
  slab(hull(-2.6, 2.6, 1.4), 6, 6, "#353b40");
  block(-2.7, -0.4, 0.5, 0.5, 5, 11, "#2c3135", "#474f55");
  block(-2.7, 0.4, 0.5, 0.5, 5, 11, "#2c3135", "#474f55");
  const dark = tone(brush, "#2c3135");
  for (const side of [-0.7, 0.7]) {
    line(brush, [point(-1.5, side, 6), point(-1.3, side, 20)], dark, 1.6);
  }
  line(brush, [point(-1.3, -0.7, 20), point(-1.3, 0.7, 20)], dark, 1.8);
  block(-1.3, 0, 0.5, 0.6, 20, 23, "#59636a");
  block(-0.2, 0, 1.1, 1, 6, 13, "#3b4349", "#59636a");
  fill(
    brush,
    [
      point(0.37, -0.42, 9.5),
      point(0.37, 0.42, 9.5),
      point(0.2, 0.42, 14.5),
      point(0.2, -0.42, 14.5),
    ],
    brush.isNight ? windowColor(brush) : tone(brush, "#a9cfe0"),
  );
}

const SAIL_PATCHES = [
  "#e58b3d",
  "#d9c08a",
  "#6f9a5b",
  "#c95f3c",
  "#e3a552",
  "#8fb0a0",
];

function drawSail(
  brush: Brush,
  point: (a: number, b: number, z: number) => Point,
  ahead: number,
  z0: number,
  z1: number,
  turn: number,
) {
  const wood = tone(brush, "#6e4a2c");
  line(brush, [point(ahead, 0, z0 - 10), point(ahead, 0, z1 + 4)], wood, 2);
  const columns = 3;
  const rows = 3;
  const corner = (c: number, r: number) => {
    const belly = Math.sin((r / rows) * Math.PI) * 0.5;
    return point(
      ahead + belly,
      -1.5 + (3 * c) / columns,
      z0 + ((z1 - z0) * r) / rows,
    );
  };
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < columns; c++) {
      const color = SAIL_PATCHES[(r * 2 + c + turn) % SAIL_PATCHES.length];
      fill(
        brush,
        [
          corner(c, r),
          corner(c + 1, r),
          corner(c + 1, r + 1),
          corner(c, r + 1),
        ],
        tone(brush, color),
      );
    }
  }
  line(brush, [point(ahead, -1.8, z1), point(ahead, 1.8, z1)], wood, 2);
}

export function drawPlayerBoat(brush: Brush, heading: Heading) {
  const { slab, block, point } = helm(brush, heading, 1.1);
  const outline: Point[] = [
    [-3.6, -1.6],
    [2.6, -1.6],
    [4.2, -0.6],
    [4.2, 0.6],
    [2.6, 1.6],
    [-3.6, 1.6],
  ];
  slab(outline, 0, 9, "#a87342", "#c79257");
  const seam = tone(brush, "#7a4f2b");
  for (const z of [3, 6]) {
    line(
      brush,
      heading === "down-left"
        ? [
            point(-3.6, -1.6, z),
            point(2.6, -1.6, z),
            point(4.2, -0.6, z),
            point(4.2, 0.6, z),
          ]
        : [
            point(-3.6, 1.6, z),
            point(2.6, 1.6, z),
            point(4.2, 0.6, z),
            point(4.2, -0.6, z),
          ],
      seam,
      0.8,
    );
  }
  block(-2.2, 0, 2.5, 2.9, 9, 28, "#b98049", "#d3a066");
  const near = heading === "down-left" ? -1.45 : 1.45;
  line(brush, [point(-3.4, near, 18.5), point(-1, near, 18.5)], seam, 1.2);
  line(
    brush,
    [point(-3, near, 23), point(-1.5, near, 23)],
    windowColor(brush),
    3.4,
  );
  line(
    brush,
    [point(-2.9, near, 13), point(-2.3, near, 13)],
    tone(brush, "#c95f3c"),
    5,
  );
  line(
    brush,
    [point(-1.8, near, 13), point(-1.3, near, 13)],
    tone(brush, "#d9c08a"),
    5,
  );

  for (const [a, b] of [
    [-3.2, -1.2],
    [-3.2, 1.2],
    [-2.2, near * 0.83],
    [-1.2, -1.2],
    [-1.2, 1.2],
  ]) {
    block(a, b, 0.5, 0.5, 28, 31, "#b98049", "#d3a066");
  }
  for (const a of [-0.6, 0.6, 1.8]) {
    block(a, near, 0.35, 0.25, 9, 13, "#b98049", "#d3a066");
  }
  line(
    brush,
    [point(-0.9, near, 13), point(2.5, near, 13)],
    tone(brush, "#d3a066"),
    1.6,
  );
  drawSail(brush, point, 0.1, 22, 46, 0);
  drawSail(brush, point, 2.3, 18, 38, 2);
}
