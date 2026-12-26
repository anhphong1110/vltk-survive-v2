import type { SimContext } from "../definitions.ts";
import { HERO_RADIUS_SU } from "../systems/heroSystem.ts";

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

export function reposition(
  ctx: SimContext,
  slot: number,
  preferredDistance: number,
  approachRange: number,
): void {
  const { hero } = ctx;
  const { x, z } = ctx.enemies.buffer;
  const distance = distanceToHero(ctx, slot);
  const holdRange = preferredDistance > 0 ? preferredDistance : approachRange;
  if (distance > holdRange) {
    ctx.moveEnemyToward(slot, hero.x, hero.z);
  } else if (distance < preferredDistance * RETREAT_RATIO) {
    ctx.moveEnemyToward(slot, 2 * x[slot]! - hero.x, 2 * z[slot]! - hero.z);
  } else {
    faceHero(ctx, slot);
  }
}
