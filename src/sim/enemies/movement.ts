import type { SimContext } from "../definitions.ts";
import { HERO_RADIUS_SU } from "../systems/heroSystem.ts";
import type { HostileProfile } from "./profile.ts";

const RETREAT_RATIO = 2 / 3;

export function distanceToHero(ctx: SimContext, slot: number): number {
  const { x, z } = ctx.enemies.buffer;
  const dx = ctx.hero.x - x[slot]!;
  const dz = ctx.hero.z - z[slot]!;
  return Math.sqrt(dx * dx + dz * dz);
}

export function isTouchingHero(ctx: SimContext, slot: number): boolean {
  const reach = ctx.enemies.buffer.radius[slot]! + HERO_RADIUS_SU;
  return distanceToHero(ctx, slot) <= reach;
}

export function faceHero(ctx: SimContext, slot: number): void {
  const { x, z, facingRadians } = ctx.enemies.buffer;
  facingRadians[slot] = Math.atan2(
    ctx.hero.z - z[slot]!,
    ctx.hero.x - x[slot]!,
  );
}

export function moveAwayFromHero(ctx: SimContext, slot: number): void {
  const { x, z } = ctx.enemies.buffer;
  const { hero } = ctx;
  ctx.moveEnemyToward(slot, 2 * x[slot]! - hero.x, 2 * z[slot]! - hero.z);
}

function approachHero(
  ctx: SimContext,
  slot: number,
  flankRadians: number,
): void {
  const { hero } = ctx;
  if (flankRadians === 0) {
    ctx.moveEnemyToward(slot, hero.x, hero.z);
    return;
  }
  const { x, z, uid } = ctx.enemies.buffer;
  const angle = uid[slot]! % 2 === 0 ? flankRadians : -flankRadians;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const dx = hero.x - x[slot]!;
  const dz = hero.z - z[slot]!;
  ctx.moveEnemyToward(
    slot,
    x[slot]! + dx * cos - dz * sin,
    z[slot]! + dx * sin + dz * cos,
  );
}

export function reposition(
  ctx: SimContext,
  slot: number,
  profile: HostileProfile,
  approachRange: number,
): void {
  const { preferredDistance } = profile;
  const distance = distanceToHero(ctx, slot);
  const holdRange = preferredDistance > 0 ? preferredDistance : approachRange;
  if (distance > holdRange) {
    approachHero(ctx, slot, profile.flankRadians);
  } else if (distance < preferredDistance * RETREAT_RATIO) {
    moveAwayFromHero(ctx, slot);
  } else {
    faceHero(ctx, slot);
  }
}
