import type { SimContext, SkillCast } from "../../definitions.ts";
import { fireDueBursts, startBursts } from "../bursts.ts";
import type { DeliveryOf, SkillForm } from "../forms.ts";
import { afflictAll, areaTargets, formHit } from "../hits.ts";
import type { DeliveryExecutor } from "./executor.ts";

type NovaForm = SkillForm<DeliveryOf<"nova">>;

function pulse(
  ctx: SimContext,
  cast: SkillCast,
  form: NovaForm,
  index: number,
): void {
  const radius =
    (form.delivery.radius + form.delivery.radiusStep * index) *
    cast.rangeScale *
    cast.radiusScale;
  const { x, z } = ctx.hero;
  const count = ctx.queryCircle(x, z, radius, areaTargets);
  const damage = cast.damage * form.damageMultiplier;
  ctx.strikeCircle(x, z, radius, formHit(form, damage, radius));
  afflictAll(ctx, areaTargets, count, form);
}

function firePulses(ctx: SimContext, cast: SkillCast, form: NovaForm): void {
  const { pulses, pulseIntervalSeconds } = form.delivery;
  fireDueBursts(ctx, cast, form, pulses, pulseIntervalSeconds, pulse);
}

export const novaDelivery: DeliveryExecutor<"nova"> = {
  activate(ctx, cast, form) {
    startBursts(cast);
    firePulses(ctx, cast, form);
  },
  activeTick: firePulses,
};
