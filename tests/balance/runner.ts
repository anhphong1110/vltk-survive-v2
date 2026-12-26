import {
  POWER_PROFILES,
  type HeroState,
  type PowerProfile,
  type SectId,
} from "../../src/contracts/index.ts";
import type { SimContent } from "../../src/sim/index.ts";
import { runCampaign } from "./campaign.ts";
import { probeSingleTargetDps } from "./dpsProbe.ts";
import { profileModifiers } from "./injectors.ts";
import type {
  BalanceOptions,
  BalanceResult,
  CampaignRun,
  DpsSample,
  Loadout,
} from "./types.ts";

interface SectBench {
  readonly options: BalanceOptions;
  readonly content: SimContent;
  readonly hero: HeroState;
  loadoutFor(wave: number, profile: PowerProfile): Loadout;
}

function createSectBench(
  options: BalanceOptions,
  content: SimContent,
  sectId: SectId,
  hero: HeroState,
): SectBench {
  const { baseStats } = options.pack;
  let measured: number | null = null;
  const unitDps = (): number => {
    measured ??= probeSingleTargetDps(
      content,
      hero,
      {
        stats: { ...baseStats, damageMultiplier: 1 },
        modifiers: { ...profileModifiers("p25"), ringBonus: null },
      },
      options.seeds[0]!,
    );
    return measured;
  };
  return {
    options,
    content,
    hero,
    loadoutFor: (wave, profile) =>
      options.pack.injector({ wave, profile, sectId, baseStats, unitDps }),
  };
}

function sampleDps(bench: SectBench): DpsSample[] {
  const { options, content, hero } = bench;
  const measured = new Map<string, number>();
  return options.waves.flatMap((wave) =>
    POWER_PROFILES.map((profile) => {
      const loadout = bench.loadoutFor(wave, profile);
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
  const { options, content, hero } = bench;
  return options.seeds.flatMap((seed) =>
    POWER_PROFILES.map((profile) =>
      runCampaign({
        options,
        content,
        hero,
        seed,
        profile,
        loadoutFor: (wave) => bench.loadoutFor(wave, profile),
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
    createSectBench(options, content, sectId, pack.heroes[sectId]!),
  );
  return {
    mode: options.mode,
    packId: pack.id,
    seeds: options.seeds,
    waves,
    sects,
    skippedWaves: requested.waves.filter((wave) => !supported.has(wave)),
    skippedSects: requested.sects.filter((sect) => !pack.heroes[sect]),
    runs: benches.flatMap(runSect),
    dps: benches.flatMap(sampleDps),
  };
}
