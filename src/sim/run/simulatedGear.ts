import {
  HERO_BASE_STATS,
  type HeroComputedStats,
  type HeroState,
} from "../../contracts/hero.ts";
import type { PowerProfile } from "../../contracts/powerCurve.ts";
import {
  profileModifiers,
  simulatedGearLoadout,
  type Loadout,
} from "../../rules/simulatedGear.ts";
import { probeSingleTargetDps } from "../dpsProbe.ts";
import type { SimContent } from "../registries.ts";

export const RUN_BASE_STATS: HeroComputedStats = {
  ...HERO_BASE_STATS,
  damageMultiplier: 1,
  attackSpeedMultiplier: 1,
  critChance: 0.05,
  critMultiplier: 1.5,
  armorPen: 0,
  lifeSteal: 0,
  pickupRadius: 80,
};

export type LoadoutProvider = (wave: number, hero: HeroState) => Loadout;

export function createSimulatedGear(
  content: SimContent,
  seed: number,
  profile: PowerProfile = "p50",
  baseStats: HeroComputedStats = RUN_BASE_STATS,
): LoadoutProvider {
  const measured = new Map<string, number>();
  const unitLoadout: Loadout = {
    stats: { ...baseStats, damageMultiplier: 1 },
    modifiers: { ...profileModifiers(profile), ringBonus: null },
  };
  return (wave, hero) => {
    const key = JSON.stringify([hero.activeSkills, hero.buffSkills]);
    let unitDps = measured.get(key);
    if (unitDps === undefined) {
      unitDps = probeSingleTargetDps(content, hero, unitLoadout, seed);
      measured.set(key, unitDps);
    }
    return simulatedGearLoadout(wave, profile, baseStats, unitDps);
  };
}
