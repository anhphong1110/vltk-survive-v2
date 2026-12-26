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
import type { DeliveryOf, SkillForm } from "../forms.ts";
import { areaTargets, formHit, strikeTarget } from "../hits.ts";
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
  const { blades, orbitRadius, bladeRadius, durationSeconds } = form.delivery;
  const damage = cast.damage * form.damageMultiplier;
  const source = formHit(form, damage, bladeRadius);
  carrier.radius = bladeRadius;
  carrier.durationSeconds = durationSeconds;
  carrier.formCode = form.code;
  carrier.anchorRadians = cast.facingRadians;
  for (let blade = 0; blade < blades; blade += 1) {
    const angle = cast.facingRadians + (blade * TWO_PI) / blades;
    carrier.x = ctx.hero.x + Math.cos(angle) * orbitRadius;
    carrier.z = ctx.hero.z + Math.sin(angle) * orbitRadius;
    carrier.member = blade;
    spawnCarrier(ctx, source);
  }
}

function moveBlade(ctx: SimContext, slot: number, form: OrbitForm): void {
  const { blades, orbitRadius, durationSeconds } = form.delivery;
  const angle =
    carrierAnchorRadians(ctx, slot) +
    ANGULAR_SPEED * carrierElapsedSeconds(ctx, slot, durationSeconds) +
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
  enemy: number,
  form: OrbitForm,
  leadRadians: number,
): boolean {
  const { blades, orbitRadius, bladeRadius, tickSeconds } = form.delivery;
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
  const { orbitRadius, bladeRadius, tickSeconds } = form.delivery;
  const lead =
    carrierAnchorRadians(ctx, slot) + ANGULAR_SPEED * tick * tickSeconds;
  const damage = ctx.projectiles.damage[slot]!;
  const reach = orbitRadius + bladeRadius;
  const { x, z } = ctx.hero;
  const count = ctx.queryCircle(x, z, reach, areaTargets);
  for (let index = 0; index < count; index += 1) {
    const enemy = areaTargets[index]!;
    if (!isInSweptArc(ctx, enemy, form, lead)) continue;
    strikeTarget(ctx, enemy, form, damage, bladeRadius);
  }
}

function convergeBurst(ctx: SimContext, slot: number, form: OrbitForm): void {
  const { explosion } = form;
  if (explosion === null) return;
  const { orbitRadius, bladeRadius } = form.delivery;
  const { x, z } = ctx.hero;
  const focus = ctx.nearestEnemy(x, z, orbitRadius + bladeRadius);
  if (focus < 0) return;
  const { buffer } = ctx.enemies;
  const damage = ctx.projectiles.damage[slot]! * explosion.damagePct;
  ctx.strikeCircle(
    buffer.x[focus]!,
    buffer.z[focus]!,
    explosion.radius,
    formHit(form, damage, explosion.radius),
  );
}

function spinBlade(ctx: SimContext, slot: number, form: OrbitForm): void {
  moveBlade(ctx, slot, form);
  if (carrierMember(ctx, slot) !== 0) return;
  const { durationSeconds, tickSeconds } = form.delivery;
  const tick = takeDueTick(ctx, slot, durationSeconds, tickSeconds);
  if (tick >= 0) slash(ctx, slot, form, tick);
  if (isCarrierExpiring(ctx, slot)) convergeBurst(ctx, slot, form);
}

export const orbitDelivery: DeliveryExecutor<"orbit"> = {
  activate: summonBlades,
  carrierTick: spinBlade,
};
