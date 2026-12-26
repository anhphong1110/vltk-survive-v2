import type {
  ActiveSkillSpec,
  SkillDelivery,
  SkillEffect,
} from "../../data/schema.ts";
import type { ElementId } from "../../contracts/elements.ts";
import type {
  ActiveSkillId,
  SkillTag,
  SkillVariantId,
} from "../../contracts/skills.ts";

type EffectOf<Kind extends SkillEffect["kind"]> = Extract<
  SkillEffect,
  { kind: Kind }
>;

export type DeliveryOf<Kind extends SkillDelivery["kind"]> = Extract<
  SkillDelivery,
  { kind: Kind }
>;

export interface SkillForm<Delivery extends SkillDelivery = SkillDelivery> {
  readonly code: number;
  readonly skillId: ActiveSkillId;
  readonly element: ElementId;
  readonly variantId: SkillVariantId | null;
  readonly tags: readonly SkillTag[];
  readonly damageMultiplier: number;
  readonly delivery: Delivery;
  readonly range: number;
  readonly activeSeconds: number;
  readonly baseDamage: number;
  readonly damagePerLevel: number;
  readonly stun: EffectOf<"stun"> | null;
  readonly slow: EffectOf<"slow"> | null;
  readonly pull: EffectOf<"pull"> | null;
  readonly execute: EffectOf<"execute"> | null;
  readonly explosion: EffectOf<"explosion"> | null;
  readonly groundFire: EffectOf<"groundFire"> | null;
  readonly healOnKill: EffectOf<"healOnKill"> | null;
}

function effectOf<Kind extends SkillEffect["kind"]>(
  effects: readonly SkillEffect[],
  kind: Kind,
): EffectOf<Kind> | null {
  const found = effects.find((effect) => effect.kind === kind);
  return (found as EffectOf<Kind> | undefined) ?? null;
}

type DeliveryKind = SkillDelivery["kind"];
type ExplosionTrigger = EffectOf<"explosion">["trigger"];

const CROWD_CONTROL_DELIVERIES: readonly DeliveryKind[] = [
  "cone",
  "nova",
  "orbit",
  "strike",
  "zone",
];

const EFFECT_DELIVERIES: Readonly<
  Record<
    Exclude<SkillEffect["kind"], "explosion">,
    readonly DeliveryKind[]
  >
> = {
  stun: CROWD_CONTROL_DELIVERIES,
  slow: CROWD_CONTROL_DELIVERIES,
  pull: ["zone"],
  execute: ["orbit", "strike"],
  groundFire: ["strike", "zone"],
  healOnKill: ["strike"],
};

const EXPLOSION_DELIVERIES: Readonly<
  Record<ExplosionTrigger, readonly DeliveryKind[]>
> = {
  kill: ["strike"],
  expire: ["orbit", "zone"],
};

function supportedDeliveries(effect: SkillEffect): readonly DeliveryKind[] {
  return effect.kind === "explosion"
    ? EXPLOSION_DELIVERIES[effect.trigger]
    : EFFECT_DELIVERIES[effect.kind];
}

function assertSupported(
  skillId: ActiveSkillId,
  delivery: DeliveryKind,
  effects: readonly SkillEffect[],
): void {
  for (const effect of effects) {
    if (!supportedDeliveries(effect).includes(delivery)) {
      throw new Error(`Unsupported effect on ${skillId}: ${effect.kind}`);
    }
  }
}

export function createSkillForms(spec: ActiveSkillSpec): readonly SkillForm[] {
  const base = {
    variantId: null,
    tags: spec.tags,
    damageMultiplier: 1,
    delivery: spec.delivery,
    effects: spec.effects,
  };
  const variants = spec.variants.map((variant) => ({
    ...variant,
    variantId: variant.id,
  }));
  return [base, ...variants].map((source, code): SkillForm => {
    assertSupported(spec.id, source.delivery.kind, source.effects);
    return {
      code,
      skillId: spec.id,
      element: spec.element,
      variantId: source.variantId,
      tags: source.tags,
      damageMultiplier: source.damageMultiplier,
      delivery: source.delivery,
      range: spec.range,
      activeSeconds: spec.phases.active,
      baseDamage: spec.baseDamage,
      damagePerLevel: spec.damagePerLevel,
      stun: effectOf(source.effects, "stun"),
      slow: effectOf(source.effects, "slow"),
      pull: effectOf(source.effects, "pull"),
      execute: effectOf(source.effects, "execute"),
      explosion: effectOf(source.effects, "explosion"),
      groundFire: effectOf(source.effects, "groundFire"),
      healOnKill: effectOf(source.effects, "healOnKill"),
    };
  });
}
