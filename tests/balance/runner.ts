import {
  POWER_PROFILES,
  type HeroState,
  type PowerProfile,
  type SectId,
} from "../../src/contracts/index.ts";
import {
  probeSingleTargetDps,
  type SimContent,
} from "../../src/sim/index.ts";
import { runCampaign } from "./campaign.ts";
import type {
  BalanceOptions,
  BalanceResult,
  CampaignRun,
  DpsSample,
  WaveLoadout,
} from "./types.ts";

interface SectBench {
  readonly options: BalanceOptions;
  readonly content: SimContent;
  readonly hero: HeroState;
  readonly gear: Readonly<Record<PowerProfile, WaveLoadout>>;
}

function createSectBench(
  options: BalanceOptions,
  content: SimContent,
  sectId: SectId,
): SectBench {
  const { baseStats, createGear } = options.pack;
  const hero = options.pack.heroes[sectId]!;
  const gearFor = (profile: PowerProfile): WaveLoadout =>
    createGear({ content, profile, baseStats, hero });
  return {
    options,
    content,
    hero,
    gear: { p25: gearFor("p25"), p50: gearFor("p50"), p90: gearFor("p90") },
  };
}

function sampleDps(
  bench: SectBench,
  runs: readonly CampaignRun[],
): DpsSample[] {
  const { options, content, hero, gear } = bench;
  const measured = new Map<string, number>();
  const loadoutAt = (wave: number, profile: PowerProfile) => {
    if (wave > options.pack.realGearLastWave) return gear[profile](wave);
    const { realLoadouts } = runs.find((run) => run.profile === profile)!;
    return realLoadouts[Math.min(wave, realLoadouts.length) - 1]!;
  };
  return options.waves.flatMap((wave) =>
    POWER_PROFILES.map((profile) => {
      const loadout = loadoutAt(wave, profile);
      const key = JSON.stringify(loadout);
      const dps =
        measured.get(key) ??
        probeSingleTargetDps(content, hero, loadout, options.seeds[0]!);
      measured.set(key, dps);
      return { sectId: hero.sectId, wave, profile, dps };
    }),
  );
}

function runSect(bench: SectBench): CampaignRun[] {
  const { options, content, hero, gear } = bench;
  return options.seeds.flatMap((seed) =>
    POWER_PROFILES.map((profile) =>
      runCampaign({
        options,
        content,
        hero,
        seed,
        profile,
        loadout: gear[profile],
      }),
    ),
  );
}

export function runBalance(requested: BalanceOptions): BalanceResult {
  const { pack } = requested;
  const supported = new Set([...pack.smokeWaves, ...pack.fullWaves]);
  const waves = requested.waves.filter((wave) => supported.has(wave));
  const sects = requested.sects.filter((sect) => pack.heroes[sect]);
  if (waves.length === 0 || sects.length === 0 || !requested.seeds.length) {
    throw new Error(`Nothing to simulate with content pack ${pack.id}`);
  }
  const options = { ...requested, waves, sects };
  const content = pack.createContent();
  const benches = sects.map((sectId) =>
    createSectBench(options, content, sectId),
  );
  const campaigns = benches.map((bench) => ({ bench, runs: runSect(bench) }));
  return {
    mode: options.mode,
    packId: pack.id,
    realGearLastWave: pack.realGearLastWave,
    seeds: options.seeds,
    waves,
    sects,
    skippedWaves: requested.waves.filter((wave) => !supported.has(wave)),
    skippedSects: requested.sects.filter((sect) => !pack.heroes[sect]),
    runs: campaigns.flatMap(({ runs }) => runs),
    dps: campaigns.flatMap(({ bench, runs }) => sampleDps(bench, runs)),
  };
}
