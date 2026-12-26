import { falloffMultiplier } from "../../../rules/falloff.ts";
import { clampX, clampZ } from "../../combat/spawns.ts";
import type { SimContext, SkillCast } from "../../definitions.ts";
import { MAX_PIERCE_HITS } from "../../pools/projectilePool.ts";
import {
  carrier,
  carrierAnchorRadians,
  carrierElapsedSeconds,
  spawnCarrier,
} from "../carriers.ts";
import type { DeliveryOf, SkillForm } from "../forms.ts";
import { areaTargets, formHit, strikeSingle } from "../hits.ts";
import type { DeliveryExecutor } from "./executor.ts";
import { aimedRadians, fanOffset } from "./fan.ts";

type BoomerangForm = SkillForm<DeliveryOf<"boomerang">>;

export const BOOMERANG_LEGS = { outbound: 0, hover: 1, back: 2 } as const;
const MAX_RETURN_OUTBOUNDS = 3;
const ARRIVAL_SLACK_SU = 0.01;

function lifetime(form: BoomerangForm, rangeScale: number): number {
  const { maxDistance, speed, hoverHits, hoverTickSeconds } = form.delivery;
  const outbound = (maxDistance * rangeScale) / speed;
  return (
    outbound * (1 + MAX_RETURN_OUTBOUNDS) + hoverHits * hoverTickSeconds + 1
  );
}

function throwBlades(
  ctx: SimContext,
  cast: SkillCast,
  form: BoomerangForm,
): void {
  const { delivery } = form;
  const count = delivery.projectiles + cast.params.projectiles;
  const damage = cast.damage * form.damageMultiplier;
  const aim = aimedRadians(ctx, cast);
  for (let index = 0; index < count; index += 1) {
    carrier.x = ctx.hero.x;
    carrier.z = ctx.hero.z;
    carrier.radius = delivery.projectileRadius * cast.radiusScale;
    carrier.durationSeconds = lifetime(form, cast.rangeScale);
    carrier.formCode = form.code;
    carrier.member = 0;
    carrier.blades = BOOMERANG_LEGS.outbound;
    carrier.anchorRadians =
      aim + fanOffset(index, count, delivery.spreadRadians);
    carrier.rangeScale = cast.rangeScale;
    carrier.radiusScale = cast.radiusScale;
    spawnCarrier(ctx, formHit(form, damage, null));
  }
}

function nearestUnhit(ctx: SimContext, slot: number, found: number): number {
  const { projectiles, enemies } = ctx;
  const { x, z, uid } = enemies.buffer;
  const originX = projectiles.buffer.x[slot]!;
  const originZ = projectiles.buffer.z[slot]!;
  let best = -1;
  let bestDistance = Infinity;
  for (let index = 0; index < found; index += 1) {
    const enemy = areaTargets[index]!;
    if (!enemies.isAlive(enemy) || projectiles.hasHit(slot, uid[enemy]!)) {
      continue;
    }
    const distance = (x[enemy]! - originX) ** 2 + (z[enemy]! - originZ) ** 2;
    const closer =
      distance < bestDistance ||
      (distance === bestDistance && uid[enemy]! < uid[best]!);
    if (!closer) continue;
    best = enemy;
    bestDistance = distance;
  }
  return best;
}

function sweep(ctx: SimContext, slot: number, form: BoomerangForm): void {
  const { projectiles } = ctx;
  const { x, z, radius } = projectiles.buffer;
  const maxHits = Math.min(form.delivery.pierce + 1, MAX_PIERCE_HITS);
  const found = ctx.queryCircle(
    x[slot]!,
    z[slot]!,
    radius[slot]!,
    areaTargets,
  );
  while (projectiles.hitCount[slot]! < maxHits) {
    const enemy = nearestUnhit(ctx, slot, found);
    if (enemy < 0) return;
    projectiles.recordHit(slot, ctx.enemies.buffer.uid[enemy]!);
    const damage =
      projectiles.damage[slot]! *
      falloffMultiplier(projectiles.hitCount[slot]!);
    strikeSingle(ctx, enemy, formHit(form, damage, null));
  }
}

function startLeg(ctx: SimContext, slot: number, leg: number): void {
  ctx.projectiles.bladeCount[slot] = leg;
  ctx.projectiles.hitCount[slot] = 0;
}

function fly(
  ctx: SimContext,
  slot: number,
  directionRadians: number,
  step: number,
): void {
  const { projectiles, dt } = ctx;
  const { x, z } = projectiles.buffer;
  const fromX = x[slot]!;
  const fromZ = z[slot]!;
  const toX = clampX(fromX + Math.cos(directionRadians) * step);
  const toZ = clampZ(fromZ + Math.sin(directionRadians) * step);
  projectiles.velocityX[slot] = (toX - fromX) / dt;
  projectiles.velocityZ[slot] = (toZ - fromZ) / dt;
}

function halt(ctx: SimContext, slot: number): void {
  ctx.projectiles.velocityX[slot] = 0;
  ctx.projectiles.velocityZ[slot] = 0;
}

function fallBack(ctx: SimContext, slot: number, form: BoomerangForm): void {
  const { x, z, radius } = ctx.projectiles.buffer;
  const dx = ctx.hero.x - x[slot]!;
  const dz = ctx.hero.z - z[slot]!;
  const distance = Math.sqrt(dx * dx + dz * dz);
  if (distance <= radius[slot]! + ARRIVAL_SLACK_SU) {
    halt(ctx, slot);
    ctx.projectiles.lifeSeconds[slot] = 0;
    return;
  }
  const step = Math.min(form.delivery.speed * ctx.dt, distance);
  fly(ctx, slot, Math.atan2(dz, dx), step);
}

function hoverHitsDealt(ctx: SimContext, slot: number): number {
  return ctx.projectiles.pierce[slot]!;
}

function countHoverHit(ctx: SimContext, slot: number): void {
  ctx.projectiles.pierce[slot] = hoverHitsDealt(ctx, slot) + 1;
}

function hover(ctx: SimContext, slot: number, form: BoomerangForm): boolean {
  const { delivery } = form;
  const { projectiles } = ctx;
  const dealt = hoverHitsDealt(ctx, slot);
  if (dealt >= delivery.hoverHits) return false;
  halt(ctx, slot);
  const travel = delivery.maxDistance * projectiles.rangeScale[slot]!;
  const hovered =
    carrierElapsedSeconds(ctx, slot) - ctx.dt - travel / delivery.speed;
  if (hovered + ctx.dt / 2 >= dealt * delivery.hoverTickSeconds) {
    startLeg(ctx, slot, BOOMERANG_LEGS.hover);
    sweep(ctx, slot, form);
    countHoverHit(ctx, slot);
  }
  return hoverHitsDealt(ctx, slot) < delivery.hoverHits;
}

function steerBlade(
  ctx: SimContext,
  slot: number,
  form: BoomerangForm,
): void {
  const { delivery } = form;
  const { projectiles } = ctx;
  const leg = projectiles.bladeCount[slot]!;
  if (leg === BOOMERANG_LEGS.outbound) {
    const travel = delivery.maxDistance * projectiles.rangeScale[slot]!;
    const flown =
      (carrierElapsedSeconds(ctx, slot) - ctx.dt) * delivery.speed;
    sweep(ctx, slot, form);
    if (flown < travel - ARRIVAL_SLACK_SU) {
      const step = Math.min(delivery.speed * ctx.dt, travel - flown);
      fly(ctx, slot, carrierAnchorRadians(ctx, slot), step);
      return;
    }
  }
  if (leg !== BOOMERANG_LEGS.back) {
    if (hover(ctx, slot, form)) return;
    startLeg(ctx, slot, BOOMERANG_LEGS.back);
  }
  sweep(ctx, slot, form);
  fallBack(ctx, slot, form);
}

export const boomerangDelivery: DeliveryExecutor<"boomerang"> = {
  activate: throwBlades,
  carrierTick: steerBlade,
};
