import {
  AOE_NARROW_ARMOR_PEN_BONUS,
  AOE_WIDE_TAN_KHI_MULTIPLIER,
  ARMOR_MITIGATION_BASE,
  type DamagePacket,
} from "../contracts/combat.ts";
import { hasAffix } from "../contracts/enemies.ts";
import type { TagBonus } from "../contracts/gear.ts";
import type { Rng } from "../contracts/rng.ts";
import type { SkillTag } from "../contracts/skills.ts";
import { targetingShape, type TargetingShape } from "./falloff.ts";

export const MIN_DAMAGE = 1;

export interface DamageModifiers {
  readonly skillScale: number;
  readonly tagBonuses: readonly TagBonus[];
  readonly elementMultiplier: number;
}

export interface DamageTarget {
  readonly armor: number;
  readonly affixMask: number;
  readonly falloffMultiplier: number;
}

export interface DamageOutcome {
  amount: number;
  critical: boolean;
}

export function tagBonusMultiplier(
  tags: readonly SkillTag[],
  bonuses: readonly TagBonus[],
): number {
  let multiplier = 1;
  for (let index = 0; index < bonuses.length; index += 1) {
    const bonus = bonuses[index]!;
    if (tags.includes(bonus.tag)) multiplier += bonus.effectPct;
  }
  return multiplier;
}

export function effectiveArmorPen(
  armorPen: number,
  shape: TargetingShape,
): number {
  const bonus = shape === "narrow" ? AOE_NARROW_ARMOR_PEN_BONUS : 0;
  return Math.min(1, Math.max(0, armorPen + bonus));
}

export function armorMitigation(armor: number, armorPen: number): number {
  const remainingArmor = Math.max(0, armor) * (1 - armorPen);
  return ARMOR_MITIGATION_BASE / (ARMOR_MITIGATION_BASE + remainingArmor);
}

export function resolveDamage(
  outcome: DamageOutcome,
  packet: DamagePacket,
  modifiers: DamageModifiers,
  target: DamageTarget,
  combatRng: Rng,
): DamageOutcome {
  const shape = targetingShape(packet.aoeRadius, packet.tags);
  const critical = combatRng.nextFloat() < packet.critChance;
  const isDispersed =
    shape === "wide" && hasAffix(target.affixMask, "tanKhi");
  const amount =
    packet.amount *
    modifiers.skillScale *
    tagBonusMultiplier(packet.tags, modifiers.tagBonuses) *
    modifiers.elementMultiplier *
    armorMitigation(target.armor, effectiveArmorPen(packet.armorPen, shape)) *
    (critical ? packet.critMultiplier : 1) *
    target.falloffMultiplier *
    (isDispersed ? AOE_WIDE_TAN_KHI_MULTIPLIER : 1);
  outcome.amount = Math.max(MIN_DAMAGE, amount);
  outcome.critical = critical;
  return outcome;
}
