import { ARENA_BOUNDS } from "../../contracts/constants.ts";
import { rollEliteAffixes } from "../affixes.ts";
import { placeEnemy } from "../combat/spawns.ts";
import { accrueSpawns } from "../spawner.ts";
import type { SimRuntime } from "../state.ts";

const SPAWN_MIN_DISTANCE_SU = 520;
const SPAWN_DISTANCE_SPREAD_SU = 160;
const BOSS_SPAWN_DISTANCE_SU = 420;

function spawnNext(rt: SimRuntime): void {
  const { spawnPlan: plan, rng } = rt;
  const { hero } = rt.snapshot;
  const angle = rng.nextFloat() * Math.PI * 2;
  const distance =
    plan.pacing === null
      ? BOSS_SPAWN_DISTANCE_SU
      : SPAWN_MIN_DISTANCE_SU + rng.nextFloat() * SPAWN_DISTANCE_SPREAD_SU;
  const dx = Math.cos(angle) * distance;
  const dz = Math.sin(angle) * distance;
  const insideX =
    hero.x + dx >= ARENA_BOUNDS.minX && hero.x + dx <= ARENA_BOUNDS.maxX;
  const insideZ =
    hero.z + dz >= ARENA_BOUNDS.minZ && hero.z + dz <= ARENA_BOUNDS.maxZ;
  const slot = placeEnemy(
    rt,
    plan.kinds[plan.spawned]!,
    insideX ? hero.x + dx : hero.x - dx,
    insideZ ? hero.z + dz : hero.z - dz,
    plan.hp[plan.spawned]!,
    true,
  );
  rollEliteAffixes(rt, slot);
  plan.spawned += 1;
}

export function updateSpawns(rt: SimRuntime): void {
  const { spawnPlan: plan, enemies } = rt;
  const total = plan.kinds.length;
  if (plan.pacing === null) {
    while (plan.spawned < total && !enemies.full) spawnNext(rt);
    return;
  }
  accrueSpawns(plan, enemies.count, rt.dt);
  while (
    plan.accumulator >= 1 &&
    plan.spawned < total &&
    enemies.count < plan.targetAlive &&
    !enemies.full
  ) {
    spawnNext(rt);
    plan.accumulator -= 1;
  }
  plan.accumulator = Math.min(plan.accumulator, 1);
}
