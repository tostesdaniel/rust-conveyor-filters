"use client";

import { useId, useState, type CSSProperties } from "react";
import { Dices } from "lucide-react";

import { PineCta } from "./cta";
import { Island } from "./island";
import { MAP_SEEDS } from "./island-terrain";
import {
  formatUsd,
  MAP_SIZES,
  PLAYER_RANGE,
  sizeServer,
  type MapSize,
} from "./server-sizing";

const PLUGINS = 20;

function Slider({
  label,
  value,
  shown,
  min,
  max,
  step,
  onChange,
}: {
  label: string;
  value: number;
  shown: string;
  min: number;
  max: number;
  step: number;
  onChange: (value: number) => void;
}) {
  const id = useId();
  const fill = ((value - min) / (max - min)) * 100;
  return (
    <div>
      <div className='flex items-baseline justify-between'>
        <label htmlFor={id}>{label}</label>
        <output htmlFor={id} className='font-semibold tabular-nums'>
          {shown}
        </output>
      </div>
      <input
        id={id}
        type='range'
        min={min}
        max={max}
        step={step}
        value={value}
        aria-valuetext={shown}
        onChange={(e) => onChange(Number(e.target.value))}
        style={{ "--fill": `${fill}%` } as CSSProperties}
        className='mt-1 block h-10 w-full cursor-pointer appearance-none rounded-md bg-[linear-gradient(to_right,var(--foreground)_var(--fill),color-mix(in_oklab,var(--foreground)_22%,transparent)_0)] bg-size-[100%_0.25rem] bg-center bg-no-repeat outline-none focus-visible:ring-2 focus-visible:ring-foreground [&::-moz-range-thumb]:size-5 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-0 [&::-moz-range-thumb]:bg-foreground [&::-webkit-slider-thumb]:size-5 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-foreground'
      />
    </div>
  );
}

export function IslandBuilder({ children }: { children: React.ReactNode }) {
  const [players, setPlayers] = useState(75);
  const [mapSize, setMapSize] = useState<MapSize>(4500);
  const server = sizeServer({ players, mapSize, plugins: PLUGINS });
  const [map, setMap] = useState(0);
  const mapIndex = MAP_SIZES.findIndex((m) => m.size === mapSize);

  return (
    <div className='mx-auto grid max-w-7xl items-center gap-x-8 px-6 lg:grid-cols-[25rem_minmax(0,1fr)]'>
      <div className='pt-12 lg:pt-20'>{children}</div>
      <div className='-mt-4 lg:relative lg:row-span-2 lg:mt-0 lg:-mr-14'>
        <Island
          mapSize={mapSize}
          players={players}
          seed={MAP_SEEDS[map]}
          width={720}
          height={540}
          className='sm:aspect-720/540'
        />
        <button
          type='button'
          onClick={() => setMap((map + 1) % MAP_SEEDS.length)}
          className='mx-auto -mt-2 mb-4 flex h-11 items-center gap-2 rounded-md px-4 font-medium transition-transform duration-150 ease-out outline-none hover:bg-foreground/8 focus-visible:ring-2 focus-visible:ring-foreground active:scale-97 lg:mb-0'
        >
          <Dices aria-hidden className='size-5' />
          Try another map
        </button>
      </div>
      <div className='pb-16 lg:pb-24'>
        <Slider
          label='Players'
          value={players}
          shown={String(players)}
          {...PLAYER_RANGE}
          onChange={setPlayers}
        />
        <Slider
          label='Map size'
          value={mapIndex}
          shown={String(mapSize)}
          min={0}
          max={MAP_SIZES.length - 1}
          step={1}
          onChange={(i) => setMapSize(MAP_SIZES[i].size)}
        />
        <div className='mt-5 flex items-center justify-between gap-4'>
          <p>
            <output className='text-4xl font-semibold tracking-tight tabular-nums'>
              {formatUsd(server.totalCents)}
            </output>{" "}
            <span className='whitespace-nowrap'>a month</span>
          </p>
          <PineCta className='h-12 px-6 text-base'>Rent this island</PineCta>
        </div>
        <p className='mt-5 text-sm text-pretty text-foreground/75'>
          This opens Pine&apos;s Rust order form, set to their smallest plan.
          Change it to{" "}
          <strong className='font-semibold text-foreground'>
            {server.slots.slots} slots, {server.ram.gb} GB of RAM and{" "}
            {server.cpu.percent}% CPU
          </strong>
          . You&apos;ll have room for {PLUGINS} plugins. Pine may show prices in
          your own currency.
        </p>
      </div>
    </div>
  );
}
