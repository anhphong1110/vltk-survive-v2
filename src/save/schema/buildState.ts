import {
  DAMAGE_SOURCES,
  DENSITY_MORPHOLOGIES,
  ELEMENTS,
  GEAR_RARITIES,
  GEAR_SLOTS,
  GEM_TIERS,
  HUYEN_LOI_ACTIVE_SKILLS,
  HUYEN_LOI_BUFF_SKILLS,
  LIET_HOA_ACTIVE_SKILLS,
  LIET_HOA_BUFF_SKILLS,
  MAX_ENHANCE_LEVEL,
  MAX_SKILL_LEVEL,
  SECTS,
  SKILL_VARIANT_KEYS,
  STATS,
  TOTAL_WAVES,
  gemId,
  skillVariantId,
  type ActiveSkillId,
  type BuffSkillId,
  type EnhanceLevel,
  type EquippedGear,
  type GearInstance,
  type LearnedActiveSkill,
  type LearnedBuffSkill,
  type SkillId,
  type SkillLevel,
  type SlotEnhance,
  type StatLine,
  type WaveResult,
} from "../../contracts/index.ts";
import {
  arrayOf,
  dictionaryOf,
  integerIn,
  isBoolean,
  isCount,
  isFiniteNumber,
  nullable,
  oneOf,
  optional,
  prefixed,
  recordOf,
  shape,
  type Guard,
} from "./guards.ts";

const activeSkillIds: readonly ActiveSkillId[] = [
  ...HUYEN_LOI_ACTIVE_SKILLS,
  ...LIET_HOA_ACTIVE_SKILLS,
];
const buffSkillIds: readonly BuffSkillId[] = [
  ...HUYEN_LOI_BUFF_SKILLS,
  ...LIET_HOA_BUFF_SKILLS,
];
const skillIds: readonly SkillId[] = [...activeSkillIds, ...buffSkillIds];

export const isSectId = oneOf(SECTS);
export const isActiveSkillId = oneOf(activeSkillIds);
export const isBuffSkillId = oneOf(buffSkillIds);
export const isSkillId = oneOf(skillIds);
export const isSkillVariantId = oneOf(
  activeSkillIds.flatMap((skillId) =>
    SKILL_VARIANT_KEYS.map((key) => skillVariantId(skillId, key)),
  ),
);
export const isSkillLevel = integerIn(1, MAX_SKILL_LEVEL) as Guard<SkillLevel>;
export const isWave = integerIn(1, TOTAL_WAVES);
export const isGemId = oneOf(
  ELEMENTS.flatMap((element) =>
    GEM_TIERS.map((tier) => gemId(element, tier)),
  ),
);
export const isRelicId = prefixed("relic:");
export const isManualId = prefixed("manual:");
export const isGearDefId = prefixed("gear:");

export const isMorphology = oneOf([...DENSITY_MORPHOLOGIES, "boss"]);

export const isStatLine = shape<StatLine>({
  stat: oneOf(STATS),
  value: isFiniteNumber,
});

export const isGearInstance = shape<GearInstance>({
  instanceId: isCount,
  defId: isGearDefId,
  slot: oneOf(GEAR_SLOTS),
  rarity: oneOf(GEAR_RARITIES),
  element: oneOf(ELEMENTS),
  sockets: arrayOf(nullable(isGemId)),
  reforgedStat: optional(isStatLine),
});

export const isEquippedGear: Guard<EquippedGear> = recordOf(
  GEAR_SLOTS,
  nullable(isCount),
);

export const isSlotEnhance: Guard<SlotEnhance> = recordOf(
  GEAR_SLOTS,
  integerIn(0, MAX_ENHANCE_LEVEL) as Guard<EnhanceLevel>,
);

export const isLearnedActiveSkill = shape<LearnedActiveSkill>({
  skillId: isActiveSkillId,
  level: isSkillLevel,
  variantId: nullable(isSkillVariantId),
});

export const isLearnedBuffSkill = shape<LearnedBuffSkill>({
  skillId: isBuffSkillId,
  level: isSkillLevel,
});

export const isWaveResult = shape<WaveResult>({
  wave: isWave,
  morphology: isMorphology,
  clearSeconds: isFiniteNumber,
  goldEarned: isFiniteNumber,
  damageTaken: isFiniteNumber,
  damageBySkill: dictionaryOf(isSkillId, isFiniteNumber),
  damageTakenBySource: optional(recordOf(DAMAGE_SOURCES, isFiniteNumber)),
  died: optional(isBoolean),
});
