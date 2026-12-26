import {
  dpsSingle,
  ehpP50,
  BOT_PROFILE_SPECS,
  type PowerProfile,
} from "../contracts/powerCurve.ts";
import { RING_BONUSES, type RingBonusId } from "../contracts/gear.ts";
import type { HeroComputedStats } from "../contracts/hero.ts";
import type { SimCombatModifiers } from "../contracts/sim.ts";
import { armorMitigation } from "./damage.ts";
import { ringDamageMultiplier } from "./gearRing.ts";

export interface Loadout {
  readonly stats: HeroComputedStats;
  readonly modifiers: SimCombatModifiers;
}

export const SIMULATED_GEAR_HP_HEADROOM = 1.25;
export const SIMULATED_GEAR_LIFE_STEAL = 0.05;

function ringBonusFor(profile: PowerProfile): RingBonusId | null {
  const open = BOT_PROFILE_SPECS[profile].minOpenRingSlots;
  if (open >= RING_BONUSES.vienMan.minOpen) return "vienMan";
  if (open >= RING_BONUSES.tamTai.minOpen) return "tamTai";
  return null;
}

export function profileModifiers(profile: PowerProfile): SimCombatModifiers {
  return {
    ringBonus: ringBonusFor(profile),
    tagBonuses: [],
    weaponElement: null,
  };
}

export function simulatedGearLoadout(
  wave: number,
  profile: PowerProfile,
  baseStats: HeroComputedStats,
  unitDps: number,
): Loadout {
  const modifiers = profileModifiers(profile);
  const damageMultiplier =
    dpsSingle(wave, profile) /
    (unitDps * ringDamageMultiplier(modifiers.ringBonus));
  const curveHp = ehpP50(wave) * armorMitigation(baseStats.armor, 0);
  const maxHp = Math.round(
    Math.max(baseStats.maxHp, curveHp) * SIMULATED_GEAR_HP_HEADROOM,
  );
  const lifeSteal = SIMULATED_GEAR_LIFE_STEAL;
  return {
    stats: { ...baseStats, damageMultiplier, maxHp, lifeSteal },
    modifiers,
  };
}
