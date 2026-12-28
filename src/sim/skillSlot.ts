import type { ElementId } from "../contracts/elements.ts";
import type {
  SkillId,
  SkillTag,
  SkillVariantId,
} from "../contracts/skills.ts";
import { SKILL_PARAMS } from "../data/schema.ts";
import type {
  ActiveSkillDefinition,
  BuffSkillDefinition,
  SkillCast,
  SkillDefinition,
  SkillParams,
} from "./definitions.ts";

const CAST_MEMORY_SIZE = 16;
export const IDLE_PHASE = -1;

function emptySkillParams(): SkillParams {
  return Object.fromEntries(
    SKILL_PARAMS.map((param) => [param, 0]),
  ) as SkillParams;
}

export class SkillSlot<Definition extends SkillDefinition> implements SkillCast {
  readonly skillId: SkillId;
  readonly element: ElementId;
  readonly tags: readonly SkillTag[];
  readonly memory = new Float64Array(CAST_MEMORY_SIZE);
  level = 1;
  variantId: SkillVariantId | null = null;
  damage = 0;
  aoeRadius: number | null = null;
  targetX = 0;
  targetZ = 0;
  impactX = 0;
  impactZ = 0;
  facingRadians = 0;
  manualAim = false;
  cooldownSeconds = 0;
  phase = IDLE_PHASE;
  phaseSeconds = 0;
  remainingSeconds = 0;
  castId = 0;
  rangeScale = 1;
  radiusScale = 1;
  powerScale = 1;
  readonly params = emptySkillParams();

  constructor(readonly definition: Definition) {
    this.skillId = definition.id;
    this.element = definition.element;
    this.tags = definition.tags;
  }

  refreshPower(): void {
    const { baseDamage, damagePerLevel, aoeRadius } = this.definition;
    this.damage =
      (baseDamage + damagePerLevel * (this.level - 1)) * this.powerScale;
    this.aoeRadius = aoeRadius;
  }
}

export interface SkillBar {
  active: SkillSlot<ActiveSkillDefinition>[];
  buffs: SkillSlot<BuffSkillDefinition>[];
}
