import {
  dpsSingle,
  ehpP50,
  BOT_PROFILE_SPECS,
  type PowerProfile,
} from "../contracts/powerCurve.ts";
import { RING_BONUSES, type RingBonusId } from "../contracts/gear.ts";
import type { HeroComputedStats } from "../contracts/hero.ts";
import type { SimCombatModifiers, SimSetup } from "../contracts/sim.ts";
import { armorMitigation } from "./damage.ts";
import { ringDamageMultiplier } from "./gearRing.ts";

export interface Loadout {
  readonly stats: HeroComputedStats;
  readonly modifiers: SimCombatModifiers;
  readonly gear?: Pick<
    SimSetup,
    | "runModifiers"
    | "shieldPct"
    | "radiusPct"
    | "legendaryEffectIds"
    | "setBonusIds"
  >;
}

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
  referenceDps: number,
): Loadout {
  const modifiers = profileModifiers(profile);
  const damageMultiplier =
    dpsSingle(wave, profile) /
    (referenceDps * ringDamageMultiplier(modifiers.ringBonus));
  const curveHp = ehpP50(wave) * armorMitigation(baseStats.armor, 0);
  const maxHp = Math.round(Math.max(baseStats.maxHp, curveHp));
  return {
    stats: { ...baseStats, damageMultiplier, maxHp },
    modifiers,
  };
}
