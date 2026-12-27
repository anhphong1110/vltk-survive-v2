import {
  POWER_PROFILES,
  type HeroState,
  type PowerProfile,
  type SectId,
} from "../../src/contracts/index.ts";
import { P50_START_LEVELS_01_30 } from "../../src/data/index.ts";
import type { Loadout } from "../../src/rules/simulatedGear.ts";
import {
  probeSingleTargetDps,
  referenceBuild,
  type SimContent,
} from "../../src/sim/index.ts";
import { runCampaign } from "./campaign.ts";
import { SHOPPER_PROFILES } from "./shopperProfiles.ts";
import type {
  BalanceOptions,
  BalanceResult,
  CampaignRun,
  DpsSample,
  RawDpsSample,
} from "./types.ts";

interface SectBench {
  readonly options: BalanceOptions;
  readonly content: SimContent;
  readonly hero: HeroState;
}

function createSectBench(
  options: BalanceOptions,
  content: SimContent,
  sectId: SectId,
): SectBench {
  return { options, content, hero: options.pack.heroes[sectId]! };
}

function sampleDps(
  bench: SectBench,
  runs: readonly CampaignRun[],
): DpsSample[] {
  const { options, content, hero } = bench;
  const measured = new Map<string, number>();
  const measure = (loadout: Loadout): number => {
    const key = JSON.stringify(loadout);
    const dps =
      measured.get(key) ??
      probeSingleTargetDps(content, hero, loadout, options.seeds[0]!);
    measured.set(key, dps);
    return dps;
  };
  const loadoutsAt = (wave: number, profile: PowerProfile) =>
    runs
      .filter((run) => run.profile === profile)
      .flatMap(({ seed, loadouts }) => {
        const loadout = loadouts[wave - 1];
        return loadout ? [{ seed, loadout }] : [];
      });
  return options.waves.flatMap((wave) =>
    POWER_PROFILES.flatMap((profile) =>
      loadoutsAt(wave, profile).map(({ seed, loadout }) => ({
        sectId: hero.sectId,
        wave,
        profile,
        seed,
        dps: measure(loadout),
      })),
    ),
  );
}

function sampleRawDps(bench: SectBench): RawDpsSample[] {
  const { options, content, hero } = bench;
  const loadout = {
    stats: { ...options.pack.baseStats, damageMultiplier: 1 },
    modifiers: { ringBonus: null, tagBonuses: [], weaponElement: null },
  };
  const measured = new Map<number, number>();
  return options.waves.map((wave) => {
    const level = P50_START_LEVELS_01_30[wave - 1] ?? hero.level;
    let dps = measured.get(level);
    if (dps === undefined) {
      const build = referenceBuild(hero, level, (id) => content.skills.has(id));
      dps = probeSingleTargetDps(content, build, loadout, options.seeds[0]!);
      measured.set(level, dps);
    }
    return { sectId: hero.sectId, wave, dps };
  });
}

function runSect(
  bench: SectBench,
  seeds: readonly number[],
): CampaignRun[] {
  const { options, content, hero } = bench;
  return seeds.flatMap((seed) =>
    POWER_PROFILES.map((profile) =>
      runCampaign({ options, content, hero, seed, profile }),
    ),
  );
}

export function runUnconstrainedP50(
  options: BalanceOptions,
  sectId: SectId,
  seed: number,
): CampaignRun {
  const content = options.pack.createContent();
  const { hero } = createSectBench(options, content, sectId);
  const shopper = {
    ...SHOPPER_PROFILES.p50,
    sinkPlan: null,
    swapsElements: true,
  };
  return runCampaign({
    options,
    content,
    hero,
    seed,
    profile: "p50",
    shopper,
  });
}

export function runShard(
  options: BalanceOptions,
  sectId: SectId,
  seeds: readonly number[],
): Pick<BalanceResult, "runs" | "dps"> {
  const content = options.pack.createContent();
  const bench = createSectBench(options, content, sectId);
  const runs = runSect(bench, seeds);
  return { runs, dps: sampleDps(bench, runs) };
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
  const campaigns = benches.map((bench) => ({
    bench,
    runs: runSect(bench, options.seeds),
  }));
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
    rawDps: benches.flatMap(sampleRawDps),
  };
}
