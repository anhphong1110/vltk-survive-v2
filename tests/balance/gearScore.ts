import {
  BOT_PROFILE_SPECS,
  type PowerProfile,
  type RunInventory,
  type SkillTag,
} from "../../src/contracts/index.ts";
import { armorMitigation } from "../../src/rules/damage.ts";
import { ringDamageMultiplier } from "../../src/rules/gearRing.ts";
import type { Loadout } from "../../src/rules/simulatedGear.ts";
import {
  createRealGear,
  type Run,
  type SimContent,
} from "../../src/sim/index.ts";
import { SHOPPER_PROFILES } from "./shopperProfiles.ts";
import { synergyWorth } from "./synergyScore.ts";

const ARMOR_PEN_WEIGHT = 0.5;
const LIFE_STEAL_WEIGHT = 10;
const SURVIVAL_WEIGHT = 0.25;
const MOBILITY_WEIGHT = 0.25;

export type ScoreInventory = (inventory: RunInventory) => number;

function tagMultiplier(
  { modifiers }: Loadout,
  skillTags: readonly (readonly SkillTag[])[],
): number {
  let bonus = 0;
  for (const tags of skillTags) {
    for (const { tag, effectPct } of modifiers.tagBonuses) {
      if (tags.includes(tag)) bonus += effectPct;
    }
  }
  return 1 + bonus / skillTags.length;
}

function offense({ stats, modifiers }: Loadout): number {
  const crit =
    1 + Math.min(1, stats.critChance) * (stats.critMultiplier - 1);
  return (
    stats.damageMultiplier *
    stats.attackSpeedMultiplier *
    crit *
    ringDamageMultiplier(modifiers.ringBonus) *
    (1 + stats.armorPen * ARMOR_PEN_WEIGHT)
  );
}

function survival({ stats }: Loadout): number {
  const effectiveHp = stats.maxHp / armorMitigation(stats.armor, 0);
  return effectiveHp * (1 + stats.lifeSteal * LIFE_STEAL_WEIGHT);
}

export function createInventoryScore(
  content: SimContent,
  run: Run,
  profile: PowerProfile,
): ScoreInventory {
  const loadoutOf = createRealGear(content);
  const { hero, wave } = run;
  const context = {
    awareness: SHOPPER_PROFILES[profile].synergy,
    wantedRingSlots: BOT_PROFILE_SPECS[profile].minOpenRingSlots,
  };
  const skillTags = hero.activeSkills.map(
    ({ skillId }) => content.skills.get(skillId).tags,
  );
  return (inventory) => {
    const loadout = loadoutOf(wave, { inventory, hero });
    const synergy = synergyWorth(inventory, loadout, context);
    const effectiveSurvival = survival(loadout) * (1 + synergy.survival);
    return (
      offense(loadout) *
      (1 + synergy.offense) *
      tagMultiplier(loadout, skillTags) *
      effectiveSurvival ** SURVIVAL_WEIGHT *
      loadout.stats.moveSpeed ** MOBILITY_WEIGHT
    );
  };
}
