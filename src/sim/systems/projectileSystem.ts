import { ARENA_BOUNDS } from "../../contracts/constants.ts";
import { DAMAGE_SOURCES } from "../../contracts/run.ts";
import { falloffMultiplier } from "../../rules/falloff.ts";
import { damageHeroFrom } from "../combat/heroDamage.ts";
import { hitEnemy, strikeCircle } from "../combat/strikes.ts";
import type { SimRuntime } from "../state.ts";
import { HERO_RADIUS_SU } from "./heroSystem.ts";

function isOutsideArena(x: number, z: number): boolean {
  return (
    x < ARENA_BOUNDS.minX ||
    x > ARENA_BOUNDS.maxX ||
    z < ARENA_BOUNDS.minZ ||
    z > ARENA_BOUNDS.maxZ
  );
}

function touchesHero(rt: SimRuntime, slot: number): boolean {
  const { x, z, radius } = rt.projectiles.buffer;
  const dx = x[slot]! - rt.snapshot.hero.x;
  const dz = z[slot]! - rt.snapshot.hero.z;
  const reach = radius[slot]! + HERO_RADIUS_SU;
  return dx * dx + dz * dz <= reach * reach;
}

function nearestUnhit(rt: SimRuntime, slot: number, found: number): number {
  const { projectiles, enemies } = rt;
  const { x, z, uid } = enemies.buffer;
  const originX = projectiles.buffer.x[slot]!;
  const originZ = projectiles.buffer.z[slot]!;
  let best = -1;
  let bestDistance = Infinity;
  for (let index = 0; index < found; index += 1) {
    const enemy = rt.projectileHits[index]!;
    if (!enemies.isAlive(enemy)) continue;
    if (projectiles.hasHit(slot, uid[enemy]!)) continue;
    const distance = (x[enemy]! - originX) ** 2 + (z[enemy]! - originZ) ** 2;
    const closer =
      distance < bestDistance ||
      (distance === bestDistance && uid[enemy]! < uid[best]!);
    if (closer) {
      best = enemy;
      bestDistance = distance;
    }
  }
  return best;
}

function impact(rt: SimRuntime, slot: number, enemy: number): void {
  const { projectiles } = rt;
  const source = rt.storedSource(
    projectiles.skillIndex[slot]!,
    projectiles.damage[slot]!,
    projectiles.buffer.elementIndex[slot]!,
    projectiles.tags[slot]!,
  );
  projectiles.recordHit(slot, rt.enemies.buffer.uid[enemy]!);
  const splash = projectiles.splashRadius[slot]!;
  if (splash > 0) {
    source.aoeRadius = splash;
    const { x, z } = projectiles.buffer;
    strikeCircle(rt, x[slot]!, z[slot]!, splash, source);
    return;
  }
  const falloff = source.tags.includes("pierce")
    ? falloffMultiplier(projectiles.hitCount[slot]!)
    : 1;
  hitEnemy(rt, enemy, source, falloff);
}

function isSpentOnEnemies(rt: SimRuntime, slot: number): boolean {
  const { projectiles } = rt;
  const { x, z, radius } = projectiles.buffer;
  const found = rt.queryCircle(
    x[slot]!,
    z[slot]!,
    radius[slot]!,
    rt.projectileHits,
  );
  let enemy = nearestUnhit(rt, slot, found);
  while (enemy >= 0) {
    impact(rt, slot, enemy);
    if (projectiles.hitCount[slot]! > projectiles.pierce[slot]!) return true;
    enemy = nearestUnhit(rt, slot, found);
  }
  return false;
}

function isSpent(rt: SimRuntime, slot: number): boolean {
  const { projectiles } = rt;
  if (projectiles.passive[slot] === 1) return false;
  if (projectiles.buffer.hostile[slot] === 0) {
    return isSpentOnEnemies(rt, slot);
  }
  if (!touchesHero(rt, slot)) return false;
  rt.legendary.onHostileProjectileTouch();
  return damageHeroFrom(
    rt,
    projectiles.damage[slot]!,
    projectiles.buffer.elementIndex[slot]!,
    projectiles.sourceUid[slot]!,
    projectiles.sourceKind[slot]!,
    DAMAGE_SOURCES[projectiles.sourceClass[slot]!]!,
  );
}

export function updateProjectiles(rt: SimRuntime): void {
  const { projectiles, dt } = rt;
  const { x, z, facingRadians } = projectiles.buffer;
  for (let slot = projectiles.count - 1; slot >= 0; slot -= 1) {
    projectiles.lifeSeconds[slot] = projectiles.lifeSeconds[slot]! - dt;
    const skillIndex = projectiles.skillIndex[slot]!;
    rt.activeCast = projectiles.castId[slot]!;
    if (skillIndex >= 0) {
      rt.skillDefinitions[skillIndex]!.onProjectileTick?.(rt, slot);
    }
    x[slot] = x[slot]! + projectiles.velocityX[slot]! * dt;
    z[slot] = z[slot]! + projectiles.velocityZ[slot]! * dt;
    facingRadians[slot] = Math.atan2(
      projectiles.velocityZ[slot]!,
      projectiles.velocityX[slot]!,
    );
    const expired =
      projectiles.lifeSeconds[slot]! <= 0 ||
      isOutsideArena(x[slot]!, z[slot]!);
    if (expired || isSpent(rt, slot)) projectiles.removeAt(slot);
    rt.activeCast = 0;
  }
}
