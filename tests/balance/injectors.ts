import {
  BOT_PROFILE_SPECS,
  dpsSingle,
  ehpP50,
  RING_BONUSES,
  type PowerProfile,
  type RingBonusId,
  type SimCombatModifiers,
} from "../../src/contracts/index.ts";
import { armorMitigation } from "../../src/rules/damage.ts";
import { ringDamageMultiplier } from "../../src/rules/gearRing.ts";
import type { GearInjector } from "./types.ts";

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

export const powerCurveInjector: GearInjector = (request) => {
  const { wave, profile, baseStats } = request;
  const modifiers = profileModifiers(profile);
  const damageMultiplier =
    dpsSingle(wave, profile) /
    (request.unitDps() * ringDamageMultiplier(modifiers.ringBonus));
  const curveHp = ehpP50(wave) * armorMitigation(baseStats.armor, 0);
  const maxHp = Math.round(Math.max(baseStats.maxHp, curveHp));
  return { stats: { ...baseStats, damageMultiplier, maxHp }, modifiers };
};
