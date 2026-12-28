import { isInsideCone } from "../../combat/shapes.ts";
import type { SimContext, SkillCast } from "../../definitions.ts";
import { fireDueBursts, startBursts } from "../bursts.ts";
import type { DeliveryOf, SkillForm } from "../forms.ts";
import { afflictAll, areaTargets, formHit } from "../hits.ts";
import { applyScorch } from "../statuses.ts";
import type { DeliveryExecutor } from "./executor.ts";

type ConeForm = SkillForm<DeliveryOf<"cone">>;

export function coneRadius(cast: SkillCast, baseRadius: number): number {
  return baseRadius * cast.rangeScale * cast.radiusScale;
}

function gatherCone(
  ctx: SimContext,
  cast: SkillCast,
  form: ConeForm,
): number {
  const { halfAngleRadians } = form.delivery;
  const { facingRadians } = cast;
  const radius = coneRadius(cast, form.delivery.radius);
  const { x, z } = ctx.hero;
  const { buffer } = ctx.enemies;
  const found = ctx.queryCircle(x, z, radius, areaTargets);
  let count = 0;
  for (let index = 0; index < found; index += 1) {
    const slot = areaTargets[index]!;
    const dx = buffer.x[slot]! - x;
    const dz = buffer.z[slot]! - z;
    if (!isInsideCone(dx, dz, facingRadians, halfAngleRadians)) continue;
    areaTargets[count] = slot;
    count += 1;
  }
  return count;
}

function quake(ctx: SimContext, cast: SkillCast, form: ConeForm): void {
  const { halfAngleRadians } = form.delivery;
  const radius = coneRadius(cast, form.delivery.radius);
  const count = gatherCone(ctx, cast, form);
  const damage = cast.damage * form.damageMultiplier;
  const { struckDamage } = ctx.enemies.status;
  for (let index = 0; index < count; index += 1) {
    struckDamage[areaTargets[index]!] = 0;
  }
  ctx.strikeCone(
    ctx.hero.x,
    ctx.hero.z,
    radius,
    cast.facingRadians,
    halfAngleRadians,
    formHit(form, damage, radius),
  );
  afflictAll(ctx, areaTargets, count, form);
  for (let index = 0; index < count; index += 1) {
    const slot = areaTargets[index]!;
    applyScorch(ctx, slot, form, struckDamage[slot]!);
  }
}

function fireQuakes(ctx: SimContext, cast: SkillCast, form: ConeForm): void {
  const { hits, hitIntervalSeconds } = form.delivery;
  fireDueBursts(ctx, cast, form, hits, hitIntervalSeconds, quake);
}

export const coneDelivery: DeliveryExecutor<"cone"> = {
  activate(ctx, cast, form) {
    startBursts(cast);
    fireQuakes(ctx, cast, form);
  },
  activeTick: fireQuakes,
};
