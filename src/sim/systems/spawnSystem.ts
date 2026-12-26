import { ARENA_BOUNDS } from "../../contracts/constants.ts";
import type { Rng } from "../../contracts/rng.ts";
import type { WaveSpec } from "../../contracts/sim.ts";
import { BOSS_SPECS } from "../../contracts/enemies.ts";
import { targetSeconds } from "../../contracts/powerCurve.ts";
import { ADAPTIVE_SPAWN } from "../../contracts/waves.ts";
import {
  spawnRatePerSecond,
  type SpawnPacing,
} from "../../rules/waveBudget.ts";
import { placeEnemy } from "../combat/spawns.ts";
import type { HostileDefinition } from "../definitions.ts";
import type { SimRuntime, SpawnPlan } from "../state.ts";

const SPAWN_MIN_DISTANCE_SU = 520;
const SPAWN_DISTANCE_SPREAD_SU = 160;
const BOSS_SPAWN_DISTANCE_SU = 420;

function spawnWeightOf(definition: HostileDefinition): number {
  return "spawnWeight" in definition ? definition.spawnWeight : 1;
}

function hpWeightOf(definition: HostileDefinition): number {
  return "hpWeight" in definition ? definition.hpWeight : 1;
}

function isEligible(definition: HostileDefinition, spec: WaveSpec): boolean {
  if (spec.morphology === "boss") {
    return (
      "phaseThresholds" in definition &&
      BOSS_SPECS[definition.id].wave === spec.wave
    );
  }
  return (
    "spawnWeight" in definition &&
    definition.firstWave <= spec.wave &&
    definition.lastWave >= spec.wave
  );
}

function pickKind(
  roster: readonly number[],
  hostiles: readonly HostileDefinition[],
  rng: Rng,
): number {
  let total = 0;
  for (const kind of roster) total += spawnWeightOf(hostiles[kind]!);
  let roll = rng.nextFloat() * total;
  for (const kind of roster) {
    roll -= spawnWeightOf(hostiles[kind]!);
    if (roll < 0) return kind;
  }
  return roster[roster.length - 1]!;
}

function pacingFor(spec: WaveSpec): SpawnPacing | null {
  if (spec.morphology === "boss") return null;
  const scheduleSeconds =
    ADAPTIVE_SPAWN.scheduleFraction * targetSeconds(spec.wave);
  return {
    scheduleSeconds,
    baseRatePerSecond: spec.enemyCount / scheduleSeconds,
    lowAliveThreshold: spec.targetAlive * ADAPTIVE_SPAWN.lowAliveFraction,
    maxRateMultiplier: ADAPTIVE_SPAWN.maxRateMultiplier,
  };
}

export function createSpawnPlan(
  spec: WaveSpec,
  hostiles: readonly HostileDefinition[],
  rng: Rng,
): SpawnPlan {
  const roster = hostiles.flatMap((definition, index) =>
    isEligible(definition, spec) ? [index] : [],
  );
  if (roster.length === 0) {
    throw new Error(`No hostile is registered for wave ${spec.wave}`);
  }
  const kinds = new Uint16Array(spec.enemyCount);
  const hp = new Float64Array(spec.enemyCount);
  let totalWeight = 0;
  for (let index = 0; index < spec.enemyCount; index += 1) {
    kinds[index] = pickKind(roster, hostiles, rng);
    totalWeight += hpWeightOf(hostiles[kinds[index]!]!);
  }
  for (let index = 0; index < spec.enemyCount; index += 1) {
    const weight = hpWeightOf(hostiles[kinds[index]!]!);
    hp[index] = (spec.totalHp * weight) / totalWeight;
  }
  return { kinds, hp, pacing: pacingFor(spec), spawned: 0, accumulator: 1 };
}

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
  placeEnemy(
    rt,
    plan.kinds[plan.spawned]!,
    insideX ? hero.x + dx : hero.x - dx,
    insideZ ? hero.z + dz : hero.z - dz,
    plan.hp[plan.spawned]!,
    true,
  );
  plan.spawned += 1;
}

export function updateSpawns(rt: SimRuntime): void {
  const { spawnPlan: plan, enemies } = rt;
  const total = plan.kinds.length;
  if (plan.pacing === null) {
    while (plan.spawned < total && !enemies.full) spawnNext(rt);
    return;
  }
  plan.accumulator +=
    spawnRatePerSecond(plan.pacing, enemies.count) * rt.dt;
  while (plan.accumulator >= 1 && plan.spawned < total && !enemies.full) {
    spawnNext(rt);
    plan.accumulator -= 1;
  }
  plan.accumulator = Math.min(plan.accumulator, 1);
}
