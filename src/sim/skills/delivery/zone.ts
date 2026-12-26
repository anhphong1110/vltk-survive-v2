import { clampX, clampZ } from "../../combat/spawns.ts";
import type { SimContext, SkillCast } from "../../definitions.ts";
import {
  carrier,
  effectLifeSeconds,
  isCarrierExpiring,
  spawnCarrier,
  takeDueTick,
} from "../carriers.ts";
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
  const { radius, durationSeconds, tickSeconds } = form.delivery;
  const damage = cast.damage * form.damageMultiplier;
  const source = formHit(form, damage, radius);
  const request = ctx.fieldRequest;
  request.x = clampX(cast.targetX);
  request.z = clampZ(cast.targetZ);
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
  carrier.anchorRadians = 0;
  spawnCarrier(ctx, source);
}

function detonate(ctx: SimContext, slot: number, form: ZoneForm): void {
  const { explosion } = form;
  if (explosion === null) return;
  const { x, z } = ctx.projectiles.buffer;
  const damage = ctx.projectiles.damage[slot]! * explosion.damagePct;
  ctx.strikeCircle(
    x[slot]!,
    z[slot]!,
    explosion.radius,
    formHit(form, damage, explosion.radius),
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

function sustainZone(ctx: SimContext, slot: number, form: ZoneForm): void {
  const { radius, durationSeconds, tickSeconds } = form.delivery;
  const { x, z } = ctx.projectiles.buffer;
  const count = ctx.queryCircle(x[slot]!, z[slot]!, radius, areaTargets);
  pullInside(ctx, slot, form, count);
  if (takeDueTick(ctx, slot, durationSeconds, tickSeconds) >= 0) {
    afflictAll(ctx, areaTargets, count, form);
  }
  if (isCarrierExpiring(ctx, slot)) detonate(ctx, slot, form);
}

export const zoneDelivery: DeliveryExecutor<"zone"> = {
  activate: placeZone,
  carrierTick: sustainZone,
};
