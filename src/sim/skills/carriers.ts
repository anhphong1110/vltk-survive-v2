import { clampX, clampZ } from "../combat/spawns.ts";
import type { HitSource, SimContext } from "../definitions.ts";

const CLOCK_EPSILON = 1e-6;

export function effectLifeSeconds(
  ctx: SimContext,
  durationSeconds: number,
): number {
  return durationSeconds - ctx.dt / 2;
}

export interface Carrier {
  x: number;
  z: number;
  radius: number;
  durationSeconds: number;
  formCode: number;
  member: number;
  anchorRadians: number;
  rangeScale: number;
  radiusScale: number;
  blades: number;
}

export const carrier: Carrier = {
  x: 0,
  z: 0,
  radius: 0,
  durationSeconds: 0,
  formCode: 0,
  member: 0,
  anchorRadians: 0,
  rangeScale: 1,
  radiusScale: 1,
  blades: 0,
};

// Passive projectiles never collide, so their collision columns hold effect state.
export function spawnCarrier(ctx: SimContext, source: HitSource): number {
  const request = ctx.projectileRequest;
  request.x = clampX(carrier.x);
  request.z = clampZ(carrier.z);
  request.directionRadians = 0;
  request.speed = 0;
  request.radius = carrier.radius;
  request.lifeSeconds = effectLifeSeconds(ctx, carrier.durationSeconds);
  request.damage = source.damage;
  request.splashRadius = 0;
  request.pierce = 0;
  const slot = ctx.spawnProjectile(source);
  if (slot < 0) return slot;
  const { projectiles } = ctx;
  projectiles.passive[slot] = 1;
  projectiles.sourceKind[slot] = carrier.formCode;
  projectiles.pierce[slot] = carrier.member;
  projectiles.splashRadius[slot] = carrier.anchorRadians;
  projectiles.rangeScale[slot] = carrier.rangeScale;
  projectiles.radiusScale[slot] = carrier.radiusScale;
  projectiles.durationSeconds[slot] = carrier.durationSeconds;
  projectiles.bladeCount[slot] = carrier.blades;
  return slot;
}

export function carrierFormCode(ctx: SimContext, slot: number): number {
  return ctx.projectiles.sourceKind[slot]!;
}

export function carrierMember(ctx: SimContext, slot: number): number {
  return ctx.projectiles.pierce[slot]!;
}

export function carrierAnchorRadians(ctx: SimContext, slot: number): number {
  return ctx.projectiles.splashRadius[slot]!;
}

export function carrierElapsedSeconds(
  ctx: SimContext,
  slot: number,
): number {
  return (
    effectLifeSeconds(ctx, ctx.projectiles.durationSeconds[slot]!) -
    ctx.projectiles.lifeSeconds[slot]!
  );
}

export function isCarrierExpiring(ctx: SimContext, slot: number): boolean {
  return ctx.projectiles.lifeSeconds[slot]! <= 0;
}

export function takeDueTick(
  ctx: SimContext,
  slot: number,
  tickSeconds: number,
): number {
  const { hitCount } = ctx.projectiles;
  const index = hitCount[slot]!;
  const dueAt = index * tickSeconds;
  const elapsed = carrierElapsedSeconds(ctx, slot);
  if (dueAt >= ctx.projectiles.durationSeconds[slot]! - CLOCK_EPSILON) return -1;
  if (elapsed + ctx.dt / 2 < dueAt) return -1;
  hitCount[slot] = index + 1;
  return index;
}
