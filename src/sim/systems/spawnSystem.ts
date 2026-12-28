import { ARENA_BOUNDS } from "../../contracts/constants.ts";
import { SUB_WAVE_RULES } from "../../contracts/waves.ts";
import { rollEliteAffixes } from "../affixes.ts";
import { placeEnemy } from "../combat/spawns.ts";
import {
  accrueSpawns,
  advanceSubWave,
  isBursting,
  releasedCount,
  subWaveIndexOf,
} from "../spawner.ts";
import type { SimRuntime } from "../state.ts";

const SPAWN_MIN_DISTANCE_SU = 520;
const SPAWN_DISTANCE_SPREAD_SU = 160;
const BOSS_SPAWN_DISTANCE_SU = 420;

function offsetInsideX(rt: SimRuntime, dx: number): number {
  const x = rt.snapshot.hero.x + dx;
  return x >= ARENA_BOUNDS.minX && x <= ARENA_BOUNDS.maxX ? dx : -dx;
}

function offsetInsideZ(rt: SimRuntime, dz: number): number {
  const z = rt.snapshot.hero.z + dz;
  return z >= ARENA_BOUNDS.minZ && z <= ARENA_BOUNDS.maxZ ? dz : -dz;
}

function spawnAngle(rt: SimRuntime): number {
  const { spawnPlan: plan, rng } = rt;
  const roll = rng.nextFloat();
  return plan.burstAngle !== null && isBursting(plan)
    ? plan.burstAngle + (roll - 0.5) * SUB_WAVE_RULES.burstArcRadians
    : roll * Math.PI * 2;
}

function spawnNext(rt: SimRuntime): number {
  const { spawnPlan: plan, rng, enemies } = rt;
  const { hero } = rt.snapshot;
  const angle = spawnAngle(rt);
  const distance =
    plan.pacing === null
      ? BOSS_SPAWN_DISTANCE_SU
      : SPAWN_MIN_DISTANCE_SU + rng.nextFloat() * SPAWN_DISTANCE_SPREAD_SU;
  const dx = offsetInsideX(rt, Math.cos(angle) * distance);
  const dz = offsetInsideZ(rt, Math.sin(angle) * distance);
  const subWave = subWaveIndexOf(plan, plan.spawned);
  const slot = placeEnemy(
    rt,
    plan.kinds[plan.spawned]!,
    hero.x + dx,
    hero.z + dz,
    plan.hp[plan.spawned]!,
    true,
  );
  if (slot >= 0) enemies.subWaveTag[slot] = subWave + 1;
  rollEliteAffixes(rt, slot, plan.subWaves[subWave]!.maxAffixes);
  plan.spawned += 1;
  return Math.atan2(dz, dx);
}

function announceSubWave(rt: SimRuntime, spawnAngleRadians: number): void {
  const { spawnPlan: plan } = rt;
  rt.snapshot.subWaveIndex = plan.activeWaveIndex;
  const event = rt.events.emit("subWaveStarted");
  event.subWaveIndex = plan.activeWaveIndex;
  event.subWaveCount = plan.subWaves.length;
  event.spawnAngleRadians = spawnAngleRadians;
}

function openSubWave(rt: SimRuntime): void {
  const angle = rt.rng.nextFloat() * Math.PI * 2;
  const reach = SPAWN_MIN_DISTANCE_SU + SPAWN_DISTANCE_SPREAD_SU / 2;
  const burstAngle = Math.atan2(
    offsetInsideZ(rt, Math.sin(angle) * reach),
    offsetInsideX(rt, Math.cos(angle) * reach),
  );
  rt.spawnPlan.burstAngle = burstAngle;
  announceSubWave(rt, burstAngle);
}

function spawnBosses(rt: SimRuntime): void {
  const { spawnPlan: plan, enemies } = rt;
  while (plan.spawned < plan.kinds.length && !enemies.full) {
    const opening = plan.spawned === 0;
    const angle = spawnNext(rt);
    if (opening) announceSubWave(rt, angle);
  }
}

export function updateSpawns(rt: SimRuntime): void {
  const { spawnPlan: plan, enemies } = rt;
  if (plan.pacing === null) return spawnBosses(rt);
  if (advanceSubWave(plan, rt.dt)) openSubWave(rt);
  accrueSpawns(plan, enemies.count, rt.dt);
  const released = releasedCount(plan);
  while (
    plan.accumulator >= 1 &&
    plan.spawned < released &&
    enemies.count < plan.targetAlive &&
    !enemies.full
  ) {
    spawnNext(rt);
    plan.accumulator -= 1;
  }
  plan.accumulator = Math.min(plan.accumulator, 1);
}
