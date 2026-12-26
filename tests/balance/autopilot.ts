import {
  ARENA_BOUNDS,
  BOT_PROFILE_SPECS,
  type PowerProfile,
  type SimInput,
  type WorldSnapshot,
} from "../../src/contracts/index.ts";
import { HERO_RADIUS_SU } from "../../src/sim/index.ts";
import {
  avoidFields,
  avoidProjectiles,
  dodgeTelegraphs,
  type Awareness,
  type Vector,
} from "./threats.ts";

const BASE_PERSONAL_SPACE_SU = 20;
const SKILLED_PERSONAL_SPACE_SU = 60;
const ENGAGE_DISTANCE_SU = 170;
const BOSS_ENGAGE_DISTANCE_SU = 110;
const BOSS_RADIUS_SU = 32;
const STRAFE_WEIGHT = 0.8;
const KITE_WEIGHT = 5;
const KITE_LIMIT = 2.5;
const DODGE_WEIGHT = 4;
const WALL_MARGIN_SU = 220;
const WALL_WEIGHT = 2;

export type Autopilot = (world: Readonly<WorldSnapshot>) => SimInput;

function nearestEnemy(world: Readonly<WorldSnapshot>): number {
  const { enemies, hero } = world;
  let best = -1;
  let bestDistance = Infinity;
  for (let slot = 0; slot < enemies.count; slot += 1) {
    const dx = enemies.x[slot]! - hero.x;
    const dz = enemies.z[slot]! - hero.z;
    const distance = dx * dx + dz * dz;
    if (distance >= bestDistance) continue;
    best = slot;
    bestDistance = distance;
  }
  return best;
}

function limit(vector: Vector, magnitude: number): void {
  const length = Math.sqrt(vector.x * vector.x + vector.z * vector.z);
  if (length <= magnitude) return;
  vector.x *= magnitude / length;
  vector.z *= magnitude / length;
}

function kite(
  world: Readonly<WorldSnapshot>,
  personalSpace: number,
  out: Vector,
): void {
  const { enemies, hero } = world;
  for (let slot = 0; slot < enemies.count; slot += 1) {
    const dx = hero.x - enemies.x[slot]!;
    const dz = hero.z - enemies.z[slot]!;
    const reach = personalSpace + enemies.radius[slot]! + HERO_RADIUS_SU;
    const squared = dx * dx + dz * dz;
    if (squared >= reach * reach || squared === 0) continue;
    const distance = Math.sqrt(squared);
    const weight = (KITE_WEIGHT * (reach - distance)) / reach / distance;
    out.x += dx * weight;
    out.z += dz * weight;
  }
}

function engage(
  world: Readonly<WorldSnapshot>,
  target: number,
  out: Vector,
): void {
  const { enemies, hero } = world;
  const dx = enemies.x[target]! - hero.x;
  const dz = enemies.z[target]! - hero.z;
  const distance = Math.sqrt(dx * dx + dz * dz);
  if (distance === 0) return;
  const reach =
    enemies.radius[target]! >= BOSS_RADIUS_SU
      ? BOSS_ENGAGE_DISTANCE_SU
      : ENGAGE_DISTANCE_SU;
  const pull = distance > reach ? 1 : 0;
  out.x += (dx * pull - dz * STRAFE_WEIGHT) / distance;
  out.z += (dz * pull + dx * STRAFE_WEIGHT) / distance;
}

function wallPush(position: number, min: number, max: number): number {
  if (position < min + WALL_MARGIN_SU) return WALL_WEIGHT;
  if (position > max - WALL_MARGIN_SU) return -WALL_WEIGHT;
  return 0;
}

function aim(
  world: Readonly<WorldSnapshot>,
  target: number,
  input: SimInput,
): void {
  input.autoAim = target < 0;
  input.aimX = target < 0 ? 0 : world.enemies.x[target]! - world.hero.x;
  input.aimZ = target < 0 ? 0 : world.enemies.z[target]! - world.hero.z;
}

export function createAutopilot(
  profile: PowerProfile,
  seed: number,
): Autopilot {
  const { dodgeRate } = BOT_PROFILE_SPECS[profile];
  const awareness: Awareness = { seed, dodgeRate };
  const personalSpace =
    BASE_PERSONAL_SPACE_SU + SKILLED_PERSONAL_SPACE_SU * dodgeRate;
  const move: Vector = { x: 0, z: 0 };
  const crowd: Vector = { x: 0, z: 0 };
  const dodge: Vector = { x: 0, z: 0 };
  const input: SimInput = {
    moveX: 0,
    moveZ: 0,
    aimX: 0,
    aimZ: 0,
    autoAim: true,
    dash: false,
    buffSlot0: true,
    buffSlot1: true,
  };
  return (world) => {
    move.x = wallPush(world.hero.x, ARENA_BOUNDS.minX, ARENA_BOUNDS.maxX);
    move.z = wallPush(world.hero.z, ARENA_BOUNDS.minZ, ARENA_BOUNDS.maxZ);
    dodge.x = 0;
    dodge.z = 0;
    crowd.x = 0;
    crowd.z = 0;
    const target = nearestEnemy(world);
    if (target >= 0) engage(world, target, move);
    kite(world, personalSpace, crowd);
    limit(crowd, KITE_LIMIT);
    avoidFields(world, dodge);
    avoidProjectiles(world, awareness, dodge);
    input.dash = dodgeTelegraphs(world, awareness, dodge);
    limit(dodge, 1);
    input.moveX = move.x + crowd.x + dodge.x * DODGE_WEIGHT;
    input.moveZ = move.z + crowd.z + dodge.z * DODGE_WEIGHT;
    aim(world, target, input);
    return input;
  };
}
