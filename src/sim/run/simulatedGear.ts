import { BOSS_SPECS } from "../../contracts/enemies.ts";
import type { HeroComputedStats, HeroState } from "../../contracts/hero.ts";
import type { PowerProfile } from "../../contracts/powerCurve.ts";
import { P50_START_LEVELS_01_30, WAVE_TABLES_01_30 } from "../../data/waves/w11_30.ts";
import { armorMitigation } from "../../rules/damage.ts";
import {
  simulatedGearLoadout,
  type Loadout,
} from "../../rules/simulatedGear.ts";
import { probeSingleTargetDps } from "../dpsProbe.ts";
import type { SimContent } from "../registries.ts";
import { RUN_BASE_STATS, startingHero } from "./heroStart.ts";
import { referenceBuild } from "./referenceBuild.ts";

const PROBE_SEED = 1;
const LAST_UNCALIBRATED_WAVE = 10;
const LAST_FULL_UPTIME_WAVE = 20;
const LATE_BOSS_UPTIME = 0.77;
const TWIN_BOSS_CLEAVE = 1.1;

export type LoadoutProvider = (wave: number) => Loadout;

export interface SimulatedGearOptions {
  readonly profile?: PowerProfile;
  readonly baseStats?: HeroComputedStats;
  readonly hero?: HeroState;
}

function singleTargetShare(content: SimContent, wave: number): number {
  const bossId = WAVE_TABLES_01_30[wave - 1]?.bossId;
  if (wave <= LAST_UNCALIBRATED_WAVE || !bossId) return 1;
  if (BOSS_SPECS[bossId].bodyCount > 1) return TWIN_BOSS_CLEAVE;
  const { armor } = content.bosses.get(bossId);
  const uptime = wave > LAST_FULL_UPTIME_WAVE ? LATE_BOSS_UPTIME : 1;
  return armorMitigation(armor, 0) * uptime;
}

export function createSimulatedGear(
  content: SimContent,
  options: SimulatedGearOptions = {},
): LoadoutProvider {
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
    return simulatedGearLoadout(
      wave,
      profile,
      baseStats,
      referenceDps(level) * singleTargetShare(content, wave),
    );
  };
}
