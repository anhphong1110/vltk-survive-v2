import type { SimContext, SkillCast } from "../../definitions.ts";
import { fireDueBursts, startBursts } from "../bursts.ts";
import type { DeliveryOf, SkillForm } from "../forms.ts";
import { formHit } from "../hits.ts";
import type { DeliveryExecutor } from "./executor.ts";
import { aimedRadians, fanOffset } from "./fan.ts";

type ProjectileForm = SkillForm<DeliveryOf<"projectile">>;

function shotCount(cast: SkillCast, form: ProjectileForm): number {
  return form.delivery.projectiles + cast.params.projectiles;
}

function shoot(
  ctx: SimContext,
  cast: SkillCast,
  form: ProjectileForm,
  index: number,
): void {
  const { delivery } = form;
  const request = ctx.projectileRequest;
  request.x = ctx.hero.x;
  request.z = ctx.hero.z;
  request.directionRadians =
    aimedRadians(ctx, cast) +
    fanOffset(index, shotCount(cast, form), delivery.spreadRadians);
  request.speed = delivery.speed;
  request.radius = delivery.projectileRadius * cast.radiusScale;
  request.lifeSeconds =
    (delivery.maxDistance * cast.rangeScale) / delivery.speed + ctx.dt / 2;
  request.damage = cast.damage * form.damageMultiplier;
  request.splashRadius = 0;
  request.pierce = delivery.pierce;
  const slot = ctx.spawnProjectile(formHit(form, request.damage, null));
  if (slot >= 0) ctx.projectiles.sourceKind[slot] = form.code;
}

function volley(
  ctx: SimContext,
  cast: SkillCast,
  form: ProjectileForm,
): void {
  const { shotIntervalSeconds } = form.delivery;
  const count = shotCount(cast, form);
  fireDueBursts(ctx, cast, form, count, shotIntervalSeconds, shoot);
}

export const projectileDelivery: DeliveryExecutor<"projectile"> = {
  activate(ctx, cast, form) {
    startBursts(cast);
    volley(ctx, cast, form);
  },
  activeTick: volley,
};
