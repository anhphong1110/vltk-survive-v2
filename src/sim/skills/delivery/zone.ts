import { clampX, clampZ } from "../../combat/spawns.ts";
import type { SimContext, SkillCast } from "../../definitions.ts";
import { firePatch, flatTickDamage, igniteGround } from "../burning.ts";
import {
  carrier,
  carrierAnchorRadians,
  effectLifeSeconds,
  isCarrierExpiring,
  spawnCarrier,
  takeDueTick,
} from "../carriers.ts";
import { lingerSeconds, markStormed, punishElites } from "../fieldExtras.ts";
import type { DeliveryOf, SkillForm } from "../forms.ts";
import {
  afflictAll,
  areaTargets,
  formHit,
  pullToward,
} from "../hits.ts";
import type { DeliveryExecutor } from "./executor.ts";

type ZoneForm = SkillForm<DeliveryOf<"zone">>;

function placeZone(ctx: SimContext, cast: SkillCast, form: ZoneForm): void {
  const { tickSeconds } = form.delivery;
  const radius = form.delivery.radius * cast.radiusScale;
  const damage = cast.damage * form.damageMultiplier;
  const x = clampX(cast.targetX);
  const z = clampZ(cast.targetZ);
  const durationSeconds =
    form.delivery.durationSeconds * (1 + cast.params.durationPct) +
    lingerSeconds(ctx, form, x, z, radius);
  markStormed(ctx, form, ctx.queryCircle(x, z, radius, areaTargets), damage);
  const source = formHit(form, damage, radius);
  const request = ctx.fieldRequest;
  request.x = x;
  request.z = z;
  cast.impactX = request.x;
  cast.impactZ = request.z;
  request.radius = radius;
  request.durationSeconds = effectLifeSeconds(ctx, durationSeconds) - ctx.dt;
  request.tickSeconds = tickSeconds;
  request.damage = damage;
  request.followHero = false;
  ctx.spawnField(source);
  carrier.x = request.x;
  carrier.z = request.z;
  carrier.radius = 0;
  carrier.durationSeconds = durationSeconds;
  carrier.formCode = form.code;
  carrier.member = 0;
  carrier.blades = 0;
  storeGroundFire(
    form.groundFire === null
      ? 0
      : flatTickDamage(form, cast, form.groundFire.tickDamage),
    1 + cast.params.durationPct,
  );
  carrier.radiusScale = cast.radiusScale;
  spawnCarrier(ctx, source);
  const ticks = Math.ceil(durationSeconds / tickSeconds - 1e-6);
  ctx.noteImpact(request.x, request.z, formHit(form, damage * ticks, radius));
}

function detonate(ctx: SimContext, slot: number, form: ZoneForm): void {
  const { explosion } = form;
  if (explosion === null) return;
  const { x, z } = ctx.projectiles.buffer;
  const damage = ctx.projectiles.damage[slot]! * explosion.damagePct;
  const radius = explosion.radius * ctx.projectiles.radiusScale[slot]!;
  ctx.strikeCircle(
    x[slot]!,
    z[slot]!,
    radius,
    formHit(form, damage, radius),
  );
}

function pullInside(
  ctx: SimContext,
  slot: number,
  form: ZoneForm,
  count: number,
): void {
  if (form.pull === null) return;
  const { x, z } = ctx.projectiles.buffer;
  for (let index = 0; index < count; index += 1) {
    const enemy = areaTargets[index]!;
    pullToward(ctx, enemy, x[slot]!, z[slot]!, form.pull.suPerSecond);
  }
}

function storeGroundFire(damage: number, durationScale: number): void {
  carrier.anchorRadians = damage;
  carrier.rangeScale = durationScale;
}

function storedFireDamage(ctx: SimContext, slot: number): number {
  return carrierAnchorRadians(ctx, slot);
}

function storedDurationScale(ctx: SimContext, slot: number): number {
  return ctx.projectiles.rangeScale[slot]!;
}

function scorch(ctx: SimContext, slot: number, form: ZoneForm): void {
  const { groundFire } = form;
  if (groundFire === null) return;
  const { x, z } = ctx.projectiles.buffer;
  firePatch.x = x[slot]!;
  firePatch.z = z[slot]!;
  firePatch.radius = groundFire.radius * ctx.projectiles.radiusScale[slot]!;
  firePatch.seconds = groundFire.seconds * storedDurationScale(ctx, slot);
  firePatch.tickSeconds = groundFire.tickSeconds;
  firePatch.damage = storedFireDamage(ctx, slot);
  igniteGround(ctx, form);
}

function sustainZone(ctx: SimContext, slot: number, form: ZoneForm): void {
  const { tickSeconds } = form.delivery;
  const radius = form.delivery.radius * ctx.projectiles.radiusScale[slot]!;
  const { x, z } = ctx.projectiles.buffer;
  const count = ctx.queryCircle(x[slot]!, z[slot]!, radius, areaTargets);
  pullInside(ctx, slot, form, count);
  const damage = ctx.projectiles.damage[slot]!;
  markStormed(ctx, form, count, damage);
  if (takeDueTick(ctx, slot, tickSeconds) >= 0) {
    afflictAll(ctx, areaTargets, count, form);
    punishElites(ctx, form, count, damage, radius);
  }
  if (!isCarrierExpiring(ctx, slot)) return;
  detonate(ctx, slot, form);
  scorch(ctx, slot, form);
}

export const zoneDelivery: DeliveryExecutor<"zone"> = {
  activate: placeZone,
  carrierTick: sustainZone,
};
