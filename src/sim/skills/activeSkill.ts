import type { ActiveSkillSpec, SkillDelivery } from "../../data/schema.ts";
import { SKILL_VARIANT_LEVEL } from "../../contracts/skills.ts";
import type { ActiveSkillDefinition, SkillCast } from "../definitions.ts";
import { carrierFormCode } from "./carriers.ts";
import { chainDelivery } from "./delivery/chain.ts";
import { coneDelivery } from "./delivery/cone.ts";
import type { DeliveryExecutor } from "./delivery/executor.ts";
import { novaDelivery } from "./delivery/nova.ts";
import { orbitDelivery } from "./delivery/orbit.ts";
import { MAX_DISTINCT_STRIKES, strikeDelivery } from "./delivery/strike.ts";
import { zoneDelivery } from "./delivery/zone.ts";
import { createSkillForms, type SkillForm } from "./forms.ts";

type ExecutorTable = {
  readonly [Kind in SkillDelivery["kind"]]?: DeliveryExecutor<Kind>;
};

const EXECUTORS: ExecutorTable = {
  chain: chainDelivery,
  cone: coneDelivery,
  nova: novaDelivery,
  orbit: orbitDelivery,
  strike: strikeDelivery,
  zone: zoneDelivery,
};

function assertDeliverable(form: SkillForm): void {
  const { delivery, skillId } = form;
  if (EXECUTORS[delivery.kind] === undefined) {
    throw new Error(`Unsupported delivery on ${skillId}: ${delivery.kind}`);
  }
  if (
    delivery.kind === "strike" &&
    delivery.distinctTargets > MAX_DISTINCT_STRIKES
  ) {
    throw new Error(`Too many distinct strikes on ${skillId}`);
  }
}

function executorFor(form: SkillForm): DeliveryExecutor {
  return EXECUTORS[form.delivery.kind] as DeliveryExecutor;
}

export function createActiveSkill(
  spec: ActiveSkillSpec,
): ActiveSkillDefinition {
  const forms = createSkillForms(spec);
  forms.forEach(assertDeliverable);
  const formOf = (cast: SkillCast): SkillForm => {
    if (cast.level < SKILL_VARIANT_LEVEL) return forms[0]!;
    for (let index = 1; index < forms.length; index += 1) {
      if (forms[index]!.variantId === cast.variantId) return forms[index]!;
    }
    return forms[0]!;
  };
  return {
    kind: "active",
    id: spec.id,
    element: spec.element,
    tags: spec.tags,
    cooldownSeconds: spec.cooldownSeconds,
    aoeRadius: spec.aoeRadius,
    baseDamage: spec.baseDamage,
    damagePerLevel: spec.damagePerLevel,
    phases: spec.phases,
    range: spec.range,
    formFor: formOf,
    onActivate(ctx, cast) {
      const form = formOf(cast);
      executorFor(form).activate(ctx, cast, form);
    },
    onActiveTick(ctx, cast) {
      const form = formOf(cast);
      executorFor(form).activeTick?.(ctx, cast, form);
    },
    onProjectileTick(ctx, slot) {
      const form = forms[carrierFormCode(ctx, slot)]!;
      executorFor(form).carrierTick?.(ctx, slot, form);
    },
  };
}
