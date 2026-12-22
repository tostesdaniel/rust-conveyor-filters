export const MAP_SIZES = [
  { size: 3000, ramMb: 4000 },
  { size: 3500, ramMb: 4750 },
  { size: 4000, ramMb: 5250 },
  { size: 4500, ramMb: 6000 },
  { size: 5000, ramMb: 7000 },
  { size: 6000, ramMb: 9000 },
] as const;

export type MapSize = (typeof MAP_SIZES)[number]["size"];

const PLAYER_RAM_MB = 15;
const PLUGIN_RAM_MB = 25;

export const MB_PER_GB = 1000;

/** Share of the rented RAM the estimate may fill. */
export const TARGET_FILL = 0.8;

export const PLAYER_RANGE = { min: 10, max: 400, step: 5 } as const;

const SLOT_OPTIONS = [
  { slots: 50, cents: 1499 },
  { slots: 75, cents: 1799 },
  { slots: 100, cents: 1999 },
  { slots: 150, cents: 2499 },
  { slots: 200, cents: 2999 },
  { slots: 300, cents: 3999 },
  { slots: 400, cents: 4999 },
] as const;

const RAM_OPTIONS = [
  { gb: 8, cents: 0 },
  { gb: 10, cents: 500 },
  { gb: 12, cents: 900 },
  { gb: 16, cents: 1300 },
  { gb: 24, cents: 1800 },
] as const;

const CPU_OPTIONS = [
  { percent: 150, name: "Normal Boost", cents: 0 },
  { percent: 200, name: "Extra Boost", cents: 300 },
  { percent: 300, name: "Ultra Boost", cents: 600 },
] as const;

export interface ServerNeeds {
  players: number;
  mapSize: MapSize;
  plugins: number;
}

function cpuForSlots(slots: number) {
  if (slots <= 50) return CPU_OPTIONS[0];
  if (slots <= 75) return CPU_OPTIONS[1];
  return CPU_OPTIONS[2];
}

export function sizeServer({ players, mapSize, plugins }: ServerNeeds) {
  const usage = {
    map: MAP_SIZES.find((m) => m.size === mapSize)!.ramMb,
    players: players * PLAYER_RAM_MB,
    plugins: plugins * PLUGIN_RAM_MB,
  };
  const usedMb = usage.map + usage.players + usage.plugins;

  const slots =
    SLOT_OPTIONS.find((o) => o.slots >= players) ??
    SLOT_OPTIONS[SLOT_OPTIONS.length - 1];
  const ram =
    RAM_OPTIONS.find((o) => usedMb <= o.gb * MB_PER_GB * TARGET_FILL) ??
    RAM_OPTIONS[RAM_OPTIONS.length - 1];
  const cpu = cpuForSlots(slots.slots);

  return {
    usage,
    usedMb,
    slots,
    ram,
    cpu,
    totalCents: slots.cents + ram.cents + cpu.cents,
  };
}

function pinePackage(name: string, slotCount: number, gb: number) {
  const slots = SLOT_OPTIONS.find((o) => o.slots === slotCount)!;
  const ram = RAM_OPTIONS.find((o) => o.gb === gb)!;
  const cpu = cpuForSlots(slotCount);
  return {
    name,
    slots,
    ram,
    cpu,
    totalCents: slots.cents + ram.cents + cpu.cents,
  };
}

export const PINE_PACKAGES = [
  pinePackage("Essential", 50, 8),
  pinePackage("Performance", 75, 12),
  pinePackage("Extreme", 100, 16),
];

export function formatUsd(cents: number): string {
  return `$${(cents / 100).toFixed(2)}`;
}
