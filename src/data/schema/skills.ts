import {
  ARENA_HALF_WIDTH_SU,
  MAX_SKILL_LEVEL,
  SECT_SPECS,
  SKILL_VARIANT_KEYS,
  skillVariantId,
  type ActiveSkillId,
  type BuffSkillId,
  type ElementId,
  type SectId,
  type SkillId,
  type SkillLevel,
  type SkillPhaseDurations,
  type SkillTag,
  type SkillVariantId,
} from "../../contracts/index.ts";
import { childPath, type Report } from "./issues.ts";
import {
  ACTIVE_SKILL_IDS,
  BUFF_SKILL_IDS,
  elementRule,
  sectRule,
  tagPoolRule,
} from "./references.ts";
import {
  arrayOf,
  between,
  byKind,
  fraction,
  inspectTick,
  nonNegative,
  nullable,
  object,
  oneOf,
  positive,
  positiveUpTo,
  refine,
  text,
  toListValidator,
  toValidator,
  type Rule,
} from "./rules.ts";
import {
  deliveryAoeRadius,
  inspectDelivery,
  skillDeliveryRule,
  variantLevelValuesRule,
  type SkillDelivery,
  type VariantLevelValues,
} from "./skillDelivery.ts";

export type SkillEffect =
  | { readonly kind: "stun"; readonly seconds: number }
  | {
      readonly kind: "slow";
      readonly speedMultiplier: number;
      readonly seconds: number;
    }
  | { readonly kind: "pull"; readonly suPerSecond: number }
  | {
      readonly kind: "execute";
      readonly hpRatio: number;
      readonly damageMultiplier: number;
    }
  | {
      readonly kind: "groundFire";
      readonly radius: number;
      readonly seconds: number;
      readonly tickSeconds: number;
      readonly tickDamage: VariantLevelValues;
    }
  | {
      readonly kind: "explosion";
      readonly trigger: "expire" | "kill";
      readonly radius: number;
      readonly damagePct: number;
    }
  | {
      readonly kind: "healOnKill";
      readonly maxHpPct: number;
      readonly maxKillsPerCast: number;
    };

export interface SkillVariantSpec {
  readonly id: SkillVariantId;
  readonly name: string;
  readonly tags: readonly SkillTag[];
  readonly damageMultiplier: number;
  readonly delivery: SkillDelivery;
  readonly effects: readonly SkillEffect[];
}

interface SkillSpecBase {
  readonly name: string;
  readonly sect: SectId;
  readonly element: ElementId;
  readonly tags: readonly SkillTag[];
  readonly cooldownSeconds: number;
  readonly aoeRadius: number | null;
  readonly baseDamage: number;
  readonly damagePerLevel: number;
}

export interface ActiveSkillSpec extends SkillSpecBase {
  readonly kind: "active";
  readonly id: ActiveSkillId;
  readonly phases: SkillPhaseDurations;
  readonly range: number;
  readonly delivery: SkillDelivery;
  readonly effects: readonly SkillEffect[];
  readonly variants: readonly [SkillVariantSpec, SkillVariantSpec];
}

export interface BuffModifierSpec {
  readonly damagePct: number;
  readonly attackSpeedPct: number;
  readonly moveSpeedPct: number;
  readonly damageReductionPct: number;
}

export interface BuffSkillSpec extends SkillSpecBase {
  readonly kind: "buff";
  readonly id: BuffSkillId;
  readonly role: "offense" | "defense";
  readonly durationSeconds: number;
  readonly auraTickSeconds: number | null;
  readonly modifiers: BuffModifierSpec;
  readonly modifiersPerLevel: BuffModifierSpec;
  readonly shieldMaxHpPct: number;
  readonly hpCostPct: number;
}

export type SkillSpec = ActiveSkillSpec | BuffSkillSpec;

const MAX_DAMAGE_REDUCTION = 0.6;
const distance = positiveUpTo(ARENA_HALF_WIDTH_SU);

export const skillEffectRule = refine(
  byKind<SkillEffect>({
    stun: { seconds: positiveUpTo(3) },
    slow: { speedMultiplier: between(0.2, 0.95), seconds: positive },
    pull: { suPerSecond: positive },
    execute: { hpRatio: fraction, damageMultiplier: between(1, 3) },
    groundFire: {
      radius: distance,
      seconds: positive,
      tickSeconds: positive,
      tickDamage: variantLevelValuesRule,
    },
    explosion: {
      trigger: oneOf(["expire", "kill"]),
      radius: distance,
      damagePct: positive,
    },
    healOnKill: { maxHpPct: fraction, maxKillsPerCast: positive },
  }),
  (effect, path, report) => {
    if (effect.kind !== "groundFire") return;
    inspectTick(
      effect.tickSeconds,
      effect.seconds,
      childPath(path, "tickSeconds"),
      report,
    );
  },
);

const variantRule = object<SkillVariantSpec>({
  id: oneOf(
    ACTIVE_SKILL_IDS.flatMap((id) =>
      SKILL_VARIANT_KEYS.map((key) => skillVariantId(id, key)),
    ),
  ),
  name: text,
  tags: tagPoolRule,
  damageMultiplier: positive,
  delivery: skillDeliveryRule,
  effects: arrayOf(skillEffectRule),
});

const variantPairRule = refine(
  arrayOf(variantRule),
  (variants, path, report) => {
    if (variants.length !== SKILL_VARIANT_KEYS.length) {
      report(path, "missingVariant", "a skill needs exactly 2 variants");
    }
  },
) as Rule<readonly [SkillVariantSpec, SkillVariantSpec]>;

const phasesRule = object<SkillPhaseDurations>({
  windup: positive,
  active: positive,
  recovery: positive,
});

const baseFields = {
  name: text,
  sect: sectRule,
  element: elementRule,
  tags: tagPoolRule,
  cooldownSeconds: positive,
  aoeRadius: nullable(distance),
  baseDamage: nonNegative,
  damagePerLevel: nonNegative,
};

const modifierRule = object<BuffModifierSpec>({
  damagePct: nonNegative,
  attackSpeedPct: nonNegative,
  moveSpeedPct: nonNegative,
  damageReductionPct: between(0, MAX_DAMAGE_REDUCTION),
});

function inspectSect(skill: SkillSpec, path: string, report: Report): void {
  const sect = SECT_SPECS[skill.sect];
  const learnable: readonly SkillId[] = [
    ...sect.activeSkills,
    ...sect.buffSkills,
  ];
  if (!learnable.includes(skill.id)) {
    report(
      childPath(path, "sect"),
      "contractMismatch",
      `${skill.id} does not belong to ${skill.sect}`,
    );
  }
  if (skill.element !== sect.element) {
    report(
      childPath(path, "element"),
      "contractMismatch",
      `${skill.sect} uses ${sect.element}`,
    );
  }
}

function inspectPhases(
  skill: ActiveSkillSpec,
  path: string,
  report: Report,
): void {
  const { windup, active, recovery } = skill.phases;
  if (windup + active + recovery > skill.cooldownSeconds) {
    report(
      childPath(path, "phases"),
      "invalidPhaseTiming",
      "phases must fit within the cooldown",
    );
  }
}

function inspectActiveShape(
  skill: ActiveSkillSpec,
  path: string,
  report: Report,
): void {
  if (skill.baseDamage <= 0 || skill.damagePerLevel <= 0) {
    report(
      childPath(path, "baseDamage"),
      "outOfRange",
      "active skills need positive damage at every level",
    );
  }
  if (skill.aoeRadius !== deliveryAoeRadius(skill.delivery)) {
    report(
      childPath(path, "aoeRadius"),
      "contractMismatch",
      "aoeRadius must equal the delivery radius",
    );
  }
  inspectDelivery(skill.delivery, skill, path, report);
}

function inspectVariants(
  skill: ActiveSkillSpec,
  path: string,
  report: Report,
): void {
  skill.variants.forEach((variant, index) => {
    const variantPath = childPath(childPath(path, "variants"), index);
    const expected = skillVariantId(skill.id, SKILL_VARIANT_KEYS[index]!);
    if (variant.id !== expected) {
      report(
        childPath(variantPath, "id"),
        "missingVariant",
        `expected ${expected}`,
      );
    }
    inspectDelivery(
      variant.delivery,
      { tags: variant.tags, phases: skill.phases, range: skill.range },
      variantPath,
      report,
    );
  });
}

function inspectBuff(skill: BuffSkillSpec, path: string, report: Report): void {
  if (skill.durationSeconds >= skill.cooldownSeconds) {
    report(
      childPath(path, "durationSeconds"),
      "invalidPhaseTiming",
      "a buff must end before its cooldown does",
    );
  }
  if (skill.auraTickSeconds !== null) {
    inspectTick(
      skill.auraTickSeconds,
      skill.durationSeconds,
      childPath(path, "auraTickSeconds"),
      report,
    );
  }
  const hasAura = skill.auraTickSeconds !== null;
  if (hasAura !== (skill.aoeRadius !== null) || hasAura !== skill.baseDamage > 0) {
    report(
      childPath(path, "auraTickSeconds"),
      "contractMismatch",
      "an aura needs a tick, a radius and damage together",
    );
  }
  const strongest = buffModifiersAtLevel(skill, MAX_SKILL_LEVEL);
  if (strongest.damageReductionPct > MAX_DAMAGE_REDUCTION) {
    report(
      childPath(path, "modifiersPerLevel.damageReductionPct"),
      "outOfRange",
      `max level exceeds ${MAX_DAMAGE_REDUCTION}`,
    );
  }
}

const activeRule = refine(
  object<Omit<ActiveSkillSpec, "kind">>({
    ...baseFields,
    id: oneOf(ACTIVE_SKILL_IDS),
    phases: phasesRule,
    range: distance,
    delivery: skillDeliveryRule,
    effects: arrayOf(skillEffectRule),
    variants: variantPairRule,
  }) as Rule<ActiveSkillSpec>,
  inspectSect,
  inspectPhases,
  inspectActiveShape,
  inspectVariants,
);

const buffRule = refine(
  object<Omit<BuffSkillSpec, "kind">>({
    ...baseFields,
    id: oneOf(BUFF_SKILL_IDS),
    role: oneOf(["offense", "defense"]),
    durationSeconds: positive,
    auraTickSeconds: nullable(positive),
    modifiers: modifierRule,
    modifiersPerLevel: modifierRule,
    shieldMaxHpPct: between(0, 1),
    hpCostPct: between(0, 0.5),
  }) as Rule<BuffSkillSpec>,
  inspectSect,
  inspectBuff,
);

const kindRule = object<{ readonly kind: SkillSpec["kind"] }>({
  kind: oneOf(["active", "buff"]),
});

export const skillRule: Rule<SkillSpec> = (value, path, report): value is SkillSpec => {
  if (!kindRule(value, path, report)) return false;
  return value.kind === "active"
    ? activeRule(value, path, report)
    : buffRule(value, path, report);
};

export const validateSkillSpec = toValidator(skillRule);
export const validateSkillSpecs = toListValidator(skillRule, "id");

export function skillDamageAtLevel(skill: SkillSpec, level: SkillLevel): number {
  return skill.baseDamage + skill.damagePerLevel * (level - 1);
}

export function buffModifiersAtLevel(
  skill: BuffSkillSpec,
  level: SkillLevel,
): BuffModifierSpec {
  const { modifiers: base, modifiersPerLevel: step } = skill;
  const gained = level - 1;
  return {
    damagePct: base.damagePct + step.damagePct * gained,
    attackSpeedPct: base.attackSpeedPct + step.attackSpeedPct * gained,
    moveSpeedPct: base.moveSpeedPct + step.moveSpeedPct * gained,
    damageReductionPct:
      base.damageReductionPct + step.damageReductionPct * gained,
  };
}
