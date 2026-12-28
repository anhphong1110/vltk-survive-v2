import { clampX, clampZ } from "../../combat/spawns.ts";
import type { SimContext, SkillCast } from "../../definitions.ts";
import {
  carrier,
  carrierAnchorRadians,
  carrierElapsedSeconds,
  carrierMember,
  isCarrierExpiring,
  spawnCarrier,
  takeDueTick,
} from "../carriers.ts";
import { dropFireTrail } from "../fieldExtras.ts";
import type { DeliveryOf, SkillForm } from "../forms.ts";
import { areaTargets, formHit, strikeTarget } from "../hits.ts";
import {
  contactBlast,
  guardAgainstElite,
  releaseSparks,
  resetContactBlasts,
} from "../lotus.ts";
import type { DeliveryExecutor } from "./executor.ts";

type OrbitForm = SkillForm<DeliveryOf<"orbit">>;

export const ORBIT_PERIOD_SECONDS = 1.6;
const TWO_PI = Math.PI * 2;
const ANGULAR_SPEED = TWO_PI / ORBIT_PERIOD_SECONDS;

function summonBlades(
  ctx: SimContext,
  cast: SkillCast,
  form: OrbitForm,
): void {
  const { delivery } = form;
  const blades = delivery.blades + cast.params.blades;
  const durationSeconds =
    delivery.durationSeconds * (1 + cast.params.durationPct);
  const orbitRadius =
    delivery.orbitRadius * cast.rangeScale * cast.radiusScale;
  const bladeRadius = delivery.bladeRadius * cast.radiusScale;
  const damage = cast.damage * form.damageMultiplier;
  const source = formHit(form, damage, bladeRadius);
  carrier.radius = bladeRadius;
  carrier.durationSeconds = durationSeconds;
  carrier.blades = blades;
  carrier.formCode = form.code;
  carrier.anchorRadians = cast.facingRadians;
  carrier.rangeScale = cast.rangeScale;
  carrier.radiusScale = cast.radiusScale;
  for (let blade = 0; blade < blades; blade += 1) {
    const angle = cast.facingRadians + (blade * TWO_PI) / blades;
    carrier.x = ctx.hero.x + Math.cos(angle) * orbitRadius;
    carrier.z = ctx.hero.z + Math.sin(angle) * orbitRadius;
    carrier.member = blade;
    spawnCarrier(ctx, source);
  }
}

function orbitReach(
  ctx: SimContext,
  slot: number,
  form: OrbitForm,
): number {
  return (
    form.delivery.orbitRadius *
    ctx.projectiles.rangeScale[slot]! *
    ctx.projectiles.radiusScale[slot]!
  );
}

function bladeSize(ctx: SimContext, slot: number, form: OrbitForm): number {
  return form.delivery.bladeRadius * ctx.projectiles.radiusScale[slot]!;
}

function moveBlade(ctx: SimContext, slot: number, form: OrbitForm): void {
  const blades = ctx.projectiles.bladeCount[slot]!;
  const orbitRadius = orbitReach(ctx, slot, form);
  const angle =
    carrierAnchorRadians(ctx, slot) +
    ANGULAR_SPEED * carrierElapsedSeconds(ctx, slot) +
    (carrierMember(ctx, slot) * TWO_PI) / blades;
  const { x, z } = ctx.projectiles.buffer;
  x[slot] = clampX(ctx.hero.x + Math.cos(angle) * orbitRadius);
  z[slot] = clampZ(ctx.hero.z + Math.sin(angle) * orbitRadius);
}

function wrapAngle(radians: number, period: number): number {
  return ((radians % period) + period) % period;
}

function isInSweptArc(
  ctx: SimContext,
  slot: number,
  enemy: number,
  form: OrbitForm,
  leadRadians: number,
): boolean {
  const { tickSeconds } = form.delivery;
  const blades = ctx.projectiles.bladeCount[slot]!;
  const orbitRadius = orbitReach(ctx, slot, form);
  const bladeRadius = bladeSize(ctx, slot, form);
  const sweptRadians = ANGULAR_SPEED * tickSeconds;
  const { x, z, radius } = ctx.enemies.buffer;
  const dx = x[enemy]! - ctx.hero.x;
  const dz = z[enemy]! - ctx.hero.z;
  const distance = Math.sqrt(dx * dx + dz * dz);
  const reach = bladeRadius + radius[enemy]!;
  if (Math.abs(distance - orbitRadius) > reach) return false;
  const cosine =
    (distance * distance + orbitRadius * orbitRadius - reach * reach) /
    (2 * distance * orbitRadius);
  const halfWidth = Math.acos(Math.max(-1, Math.min(1, cosine)));
  const behind = wrapAngle(
    leadRadians - Math.atan2(dz, dx) + halfWidth,
    TWO_PI / blades,
  );
  return behind <= sweptRadians + 2 * halfWidth;
}

function slash(
  ctx: SimContext,
  slot: number,
  form: OrbitForm,
  tick: number,
): void {
  const { tickSeconds } = form.delivery;
  const bladeRadius = bladeSize(ctx, slot, form);
  const lead =
    carrierAnchorRadians(ctx, slot) + ANGULAR_SPEED * tick * tickSeconds;
  const damage = ctx.projectiles.damage[slot]!;
  const reach = orbitReach(ctx, slot, form) + bladeRadius;
  const { x, z } = ctx.hero;
  const count = ctx.queryCircle(x, z, reach, areaTargets);
  resetContactBlasts();
  let guarded = false;
  for (let index = 0; index < count; index += 1) {
    const enemy = areaTargets[index]!;
    if (!isInSweptArc(ctx, slot, enemy, form, lead)) continue;
    guarded ||= guardAgainstElite(ctx, enemy, form);
    if (form.contactBlast === null) {
      strikeTarget(ctx, enemy, form, damage, bladeRadius);
    } else {
      const scale = ctx.projectiles.radiusScale[slot]!;
      const radius = form.contactBlast.radius * scale;
      contactBlast(ctx, enemy, form, damage, radius);
    }
  }
}

function convergeBurst(ctx: SimContext, slot: number, form: OrbitForm): void {
  const { explosion } = form;
  if (explosion === null) return;
  const reach = orbitReach(ctx, slot, form) + bladeSize(ctx, slot, form);
  const radius = explosion.radius * ctx.projectiles.radiusScale[slot]!;
  const { x, z } = ctx.hero;
  const focus = ctx.nearestEnemy(x, z, reach);
  if (focus < 0) return;
  const { buffer } = ctx.enemies;
  const damage = ctx.projectiles.damage[slot]! * explosion.damagePct;
  ctx.strikeCircle(
    buffer.x[focus]!,
    buffer.z[focus]!,
    radius,
    formHit(form, damage, radius),
  );
}

function spinBlade(ctx: SimContext, slot: number, form: OrbitForm): void {
  if (!ctx.projectiles.passive[slot]) return;
  moveBlade(ctx, slot, form);
  if (isCarrierExpiring(ctx, slot)) releaseSparks(ctx, slot, form);
  const leads = carrierMember(ctx, slot) === 0;
  if (!leads && form.fireTrail === null) return;
  const { tickSeconds } = form.delivery;
  const tick = takeDueTick(ctx, slot, tickSeconds);
  if (tick >= 0) {
    if (leads) slash(ctx, slot, form, tick);
    dropFireTrail(ctx, slot, form, orbitReach(ctx, slot, form));
  }
  if (leads && isCarrierExpiring(ctx, slot)) convergeBurst(ctx, slot, form);
}

export const orbitDelivery: DeliveryExecutor<"orbit"> = {
  activate: summonBlades,
  carrierTick: spinBlade,
};
