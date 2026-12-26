import { GEAR_SLOTS, type ManualId, type TagBonus } from "../../contracts/gear.ts";
import type { HeroComputedStats, HeroState } from "../../contracts/hero.ts";
import type { RunInventory } from "../../contracts/run.ts";
import type { SkillTag } from "../../contracts/skills.ts";
import { STATS, type StatId } from "../../contracts/stats.ts";
import {
  aggregateGearBonuses,
  type GearBonuses,
} from "../../data/gear/aggregate.ts";
import { potionStats, weaponTagResonance } from "../../rules/economy.ts";
import { findGear, ringWearing } from "../../rules/gearInventory.ts";
import type { Loadout } from "../../rules/simulatedGear.ts";
import type { SimContent } from "../registries.ts";
import { RUN_BASE_STATS } from "./heroStart.ts";
import type { LoadoutProvider } from "./simulatedGear.ts";

function equippedGear(inventory: RunInventory) {
  return GEAR_SLOTS.flatMap((slot) => {
    const id = inventory.equipped[slot];
    const item = id === null ? undefined : findGear(inventory, id);
    return item ?? [];
  });
}

function statTotals(
  bonuses: GearBonuses,
  inventory: RunInventory,
): Record<StatId, number> {
  const totals = Object.fromEntries(
    STATS.map((stat) => [stat, bonuses.stats[stat]]),
  ) as Record<StatId, number>;
  for (const { stat, value } of potionStats(inventory.potions)) {
    totals[stat] += value;
  }
  return totals;
}

function computedStats(
  base: HeroComputedStats,
  bonuses: GearBonuses,
  inventory: RunInventory,
): HeroComputedStats {
  const totals = statTotals(bonuses, inventory);
  const { maxHpPct, critDamagePct } = bonuses.resonance;
  return {
    ...base,
    maxHp: Math.round((base.maxHp + totals.maxHp) * (1 + maxHpPct)),
    armor: base.armor + totals.armor,
    armorPen: base.armorPen + totals.armorPen,
    damageMultiplier: base.damageMultiplier + totals.damagePct,
    attackSpeedMultiplier:
      base.attackSpeedMultiplier + totals.attackSpeedPct,
    critChance: base.critChance + totals.critChance,
    critMultiplier: base.critMultiplier + critDamagePct,
    lifeSteal: base.lifeSteal + totals.lifeStealPct,
    moveSpeed: base.moveSpeed * (1 + totals.moveSpeedPct),
    pickupRadius: base.pickupRadius * (1 + totals.pickupRadiusPct),
  };
}

function tagBonuses(
  bonuses: GearBonuses,
  inventory: RunInventory,
  mainTag: SkillTag | undefined,
): TagBonus[] {
  const passives = bonuses.effects.flatMap((effect) =>
    effect.kind === "tagDamage"
      ? [{ tag: effect.tag, effectPct: effect.damagePct }]
      : [],
  );
  const resonance = mainTag
    ? weaponTagResonance(inventory.slotEnhance, mainTag)
    : null;
  return resonance ? [...passives, resonance] : passives;
}

export function realGearLoadout(
  inventory: RunInventory,
  mainTag: SkillTag | undefined,
  baseStats: HeroComputedStats = RUN_BASE_STATS,
  manualIds: readonly ManualId[] = [],
): Loadout {
  const bonuses = aggregateGearBonuses({
    equipped: equippedGear(inventory),
    slotEnhance: inventory.slotEnhance,
    manualIds,
    relicId: null,
  });
  return {
    stats: computedStats(baseStats, bonuses, inventory),
    modifiers: {
      ringBonus: ringWearing(inventory).bonus,
      tagBonuses: tagBonuses(bonuses, inventory, mainTag),
      weaponElement: bonuses.weaponElement,
    },
    gear: {
      runModifiers: bonuses.runModifiers,
      shieldPct: bonuses.resonance.shieldPct,
      radiusPct: bonuses.resonance.radiusPct,
      legendaryEffectIds: bonuses.legendaryEffectIds,
      setBonusIds: bonuses.setBonusIds,
    },
  };
}

function mainSkillTag(
  content: SimContent,
  hero: HeroState,
): SkillTag | undefined {
  const [main] = hero.activeSkills;
  return main && content.skills.get(main.skillId).tags[0];
}

export function createRealGear(content: SimContent): LoadoutProvider {
  return (_wave, { inventory, hero, manualIds }) =>
    realGearLoadout(
      inventory,
      mainSkillTag(content, hero),
      RUN_BASE_STATS,
      manualIds,
    );
}
