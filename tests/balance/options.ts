import { parseArgs } from "node:util";
import { assertWave, SECTS, TOTAL_WAVES } from "../../src/contracts/index.ts";
import { activePack } from "./content.ts";
import { MIN_P50_SEEDS } from "./metrics.ts";
import type { BalanceOptions, ContentPack } from "./types.ts";

const DEFAULT_FULL_SEEDS = 10;

function sequence(first: number, last: number): number[] {
  return Array.from({ length: last - first + 1 }, (_, i) => first + i);
}

export function smokeOptions(pack: ContentPack = activePack): BalanceOptions {
  return {
    mode: "smoke",
    pack,
    seeds: [1],
    waves: pack.smokeWaves,
    sects: SECTS.filter((sect) => pack.heroes[sect]),
  };
}

export function fullOptions(pack: ContentPack = activePack): BalanceOptions {
  return {
    mode: "full",
    pack,
    seeds: sequence(1, DEFAULT_FULL_SEEDS),
    waves: sequence(1, TOTAL_WAVES),
    sects: SECTS,
  };
}

function parseSeeds(text: string): number[] {
  const count = Number(text);
  if (!Number.isInteger(count) || count < 1) {
    throw new RangeError(`--seeds must be a positive integer: ${text}`);
  }
  return sequence(1, count);
}

function parseWaves(text: string): number[] {
  const match = /^(\d+)(?:-(\d+))?$/.exec(text);
  const first = Number(match?.[1]);
  const last = Number(match?.[2] ?? match?.[1]);
  assertWave(first);
  assertWave(last);
  if (last < first) throw new RangeError(`--waves range is reversed: ${text}`);
  return sequence(first, last);
}

export function parseOptions(args: readonly string[]): BalanceOptions {
  const { values } = parseArgs({
    args: [...args],
    options: {
      full: { type: "boolean", default: false },
      seeds: { type: "string" },
      waves: { type: "string" },
    },
  });
  const defaults = values.full
    ? fullOptions()
    : { ...smokeOptions(), seeds: sequence(1, MIN_P50_SEEDS) };
  return {
    ...defaults,
    seeds: values.seeds ? parseSeeds(values.seeds) : defaults.seeds,
    waves: values.waves ? parseWaves(values.waves) : defaults.waves,
  };
}
