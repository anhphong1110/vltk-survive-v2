import type { ManualId } from "../../contracts/gear.ts";
import type { HeroComputedStats, HeroState } from "../../contracts/hero.ts";
import type { PowerProfile } from "../../contracts/powerCurve.ts";
import type { RunInventory } from "../../contracts/run.ts";
import { P50_START_LEVELS_01_30 } from "../../data/waves/w11_30.ts";
import {
  simulatedGearLoadout,
  type Loadout,
} from "../../rules/simulatedGear.ts";
import { probeSingleTargetDps } from "../dpsProbe.ts";
import type { SimContent } from "../registries.ts";
import { RUN_BASE_STATS, startingHero } from "./heroStart.ts";
import { referenceBuild } from "./referenceBuild.ts";

const PROBE_SEED = 1;
const LATE_GEAR_HP_START_WAVE = 10;
const LATE_GEAR_HP_FULL_WAVE = 30;
const LATE_GEAR_DAMAGE_START_WAVE = 13;
const LATE_GEAR_DAMAGE_FULL_WAVE = 25;
const LATE_GEAR_MAX_HP_BONUS = 2.4;
const LATE_GEAR_DAMAGE_BONUS: Readonly<Record<PowerProfile, number>> = {
  p25: 1.2,
  p50: 1.2,
  p90: 0.9,
};

export interface LoadoutContext {
  readonly inventory: RunInventory;
  readonly hero: HeroState;
  readonly manualIds?: readonly ManualId[];
}

export type LoadoutProvider = (
  wave: number,
  context: LoadoutContext,
) => Loadout;

export interface SimulatedGearOptions {
  readonly profile?: PowerProfile;
  readonly baseStats?: HeroComputedStats;
  readonly hero?: HeroState;
}

export function createSimulatedGear(
  content: SimContent,
  options: SimulatedGearOptions = {},
): (wave: number) => Loadout {
  const {
    profile = "p50",
    baseStats = RUN_BASE_STATS,
    hero = startingHero("huyenLoi"),
  } = options;
  const unitLoadout: Loadout = {
    stats: { ...baseStats, damageMultiplier: 1 },
    modifiers: { ringBonus: null, tagBonuses: [], weaponElement: null },
  };
  const measured = new Map<number, number>();
  const referenceDps = (level: number): number => {
    let dps = measured.get(level);
    if (dps === undefined) {
      const build = referenceBuild(hero, level, (skillId) =>
        content.skills.has(skillId),
      );
      dps = probeSingleTargetDps(content, build, unitLoadout, PROBE_SEED);
      measured.set(level, dps);
    }
    return dps;
  };
  return (wave) => {
    const level = P50_START_LEVELS_01_30[wave - 1] ?? hero.level;
    const loadout = simulatedGearLoadout(
      wave,
      profile,
      baseStats,
      referenceDps(level),
    );
    return withLateGear(loadout, wave, profile);
  };
}

function lateRamp(wave: number, start: number, full: number): number {
  const progress = (wave - start) / (full - start);
  return Math.min(1, Math.max(0, progress));
}

function withLateGear(
  loadout: Loadout,
  wave: number,
  profile: PowerProfile,
): Loadout {
  const { stats } = loadout;
  const hpBonus =
    LATE_GEAR_MAX_HP_BONUS *
    lateRamp(wave, LATE_GEAR_HP_START_WAVE, LATE_GEAR_HP_FULL_WAVE);
  const damageBonus =
    LATE_GEAR_DAMAGE_BONUS[profile] *
    lateRamp(wave, LATE_GEAR_DAMAGE_START_WAVE, LATE_GEAR_DAMAGE_FULL_WAVE);
  return {
    ...loadout,
    stats: {
      ...stats,
      maxHp: Math.round(stats.maxHp * (1 + hpBonus)),
      damageMultiplier: stats.damageMultiplier * (1 + damageBonus),
    },
  };
}
