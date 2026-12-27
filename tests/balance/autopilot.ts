import {
  ARENA_BOUNDS,
  BOT_PROFILE_SPECS,
  type PowerProfile,
  type SimInput,
  type WorldSnapshot,
} from "../../src/contracts/index.ts";
import { createHazardScanner } from "./hazards.ts";
import { createSteering } from "./steering.ts";
import type { Vector } from "./surroundings.ts";

const BASE_PERSONAL_SPACE_SU = 10;
const SKILLED_PERSONAL_SPACE_SU = 20;
const ENGAGE_DISTANCE_SU = 110;
const BOSS_ENGAGE_DISTANCE_SU = 115;
const BOSS_RADIUS_SU = 32;
const STRAFE_WEIGHT = 0.8;
const FAR_REACH_MULTIPLIER = 2;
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

function normalize(vector: Vector): void {
  const length = Math.sqrt(vector.x * vector.x + vector.z * vector.z);
  if (length <= 1) return;
  vector.x /= length;
  vector.z /= length;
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
  const strafe = distance > reach * FAR_REACH_MULTIPLIER ? 0 : STRAFE_WEIGHT;
  out.x += (dx * pull - dz * strafe) / distance;
  out.z += (dz * pull + dx * strafe) / distance;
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
  const steer = createSteering(
    BASE_PERSONAL_SPACE_SU + SKILLED_PERSONAL_SPACE_SU * dodgeRate,
  );
  const scanHazards = createHazardScanner({ seed, dodgeRate });
  const desired: Vector = { x: 0, z: 0 };
  const input: SimInput = {
    moveX: 0,
    moveZ: 0,
    aimX: 0,
    aimZ: 0,
    autoAim: true,
    aimAssist: false,
    dash: false,
    buffSlot0: true,
    buffSlot1: true,
  };
  return (world) => {
    desired.x = wallPush(world.hero.x, ARENA_BOUNDS.minX, ARENA_BOUNDS.maxX);
    desired.z = wallPush(world.hero.z, ARENA_BOUNDS.minZ, ARENA_BOUNDS.maxZ);
    const target = nearestEnemy(world);
    if (target >= 0) engage(world, target, desired);
    normalize(desired);
    const { move, dash } = steer(world, scanHazards(world), desired);
    input.moveX = move.x;
    input.moveZ = move.z;
    input.dash = dash;
    aim(world, target, input);
    return input;
  };
}
