import {
  BOSSES,
  ELEMENTS,
  ELITE_AFFIXES,
  EVENTS,
  GEAR_RARITIES,
  GEAR_SETS,
  GEAR_SLOTS,
  GEM_TIERS,
  HUYEN_LOI_ACTIVE_SKILLS,
  HUYEN_LOI_BUFF_SKILLS,
  LEGENDARY_EFFECTS,
  LIET_HOA_ACTIVE_SKILLS,
  LIET_HOA_BUFF_SKILLS,
  POTIONS,
  SECTS,
  SKILL_TAGS,
  STATS,
  TOTAL_WAVES,
  type ActiveSkillId,
  type BuffSkillId,
  type SkillId,
  type StatLine,
} from "../../contracts/index.ts";
import {
  integerBetween,
  nonZero,
  object,
  oneOf,
  prefixedId,
  uniquePool,
} from "./rules.ts";

export const ACTIVE_SKILL_IDS: readonly ActiveSkillId[] = [
  ...HUYEN_LOI_ACTIVE_SKILLS,
  ...LIET_HOA_ACTIVE_SKILLS,
];
export const BUFF_SKILL_IDS: readonly BuffSkillId[] = [
  ...HUYEN_LOI_BUFF_SKILLS,
  ...LIET_HOA_BUFF_SKILLS,
];
export const SKILL_IDS: readonly SkillId[] = [
  ...ACTIVE_SKILL_IDS,
  ...BUFF_SKILL_IDS,
];

export const elementRule = oneOf(ELEMENTS, "unknownElement");
export const tagRule = oneOf(SKILL_TAGS, "unknownTag");
export const tagPoolRule = uniquePool(tagRule);
export const rarityRule = oneOf(GEAR_RARITIES, "unknownRarity");
export const slotRule = oneOf(GEAR_SLOTS);
export const statRule = oneOf(STATS);
export const statLineRule = object<StatLine>({
  stat: statRule,
  value: nonZero,
});
export const sectRule = oneOf(SECTS);
export const affixRule = oneOf(ELITE_AFFIXES);
export const bossRule = oneOf(BOSSES);
export const eventRule = oneOf(EVENTS);
export const gearSetRule = oneOf(GEAR_SETS);
export const legendaryRule = oneOf(LEGENDARY_EFFECTS);
export const potionRule = oneOf(POTIONS);
export const gemTierRule = oneOf(GEM_TIERS, "outOfRange");
export const waveRule = integerBetween(1, TOTAL_WAVES);
export const enemyIdRule = prefixedId("enemy:");
export const gearDefIdRule = prefixedId("gear:");
export const manualIdRule = prefixedId("manual:");
export const relicIdRule = prefixedId("relic:");
