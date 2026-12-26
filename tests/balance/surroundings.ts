import {
  ARENA_BOUNDS,
  FIXED_DT_SECONDS,
  HERO_BASE_STATS,
  type MovingEntityBuffer,
  type WorldSnapshot,
} from "../../src/contracts/index.ts";
import { HERO_RADIUS_SU } from "../../src/sim/index.ts";
import type { Hazards } from "./hazards.ts";

const SAMPLE_SECONDS = [0.12, 0.35] as const;
const NEARBY_SU = 320;
const MAX_PREDICTED_SPEED_SU = 800;
const APPROACH_HORIZON_SECONDS = 0.45;
const APPROACH_MARGIN_SU = 12;
const CHARGE_SPEED_SU = 400;
const CHARGE_WEIGHT = 10;
const PROJECTILE_WEIGHT = 6;
const FIELD_MARGIN_SU = 14;
const FIELD_WEIGHT = 3;
const WALL_DANGER_SU = 140;
const WALL_WEIGHT = 2;
const CROWD_WEIGHT = 1;
const CONTACT_WEIGHT = 8;
const BOMBER_SPACE_SU: Readonly<Record<string, number>> = {
  "enemy:dangDong": 120,
  "enemy:hoaBinh": 120,
};

const MOVE_SPEED = HERO_BASE_STATS.moveSpeed;
const HERO_RADIUS = HERO_RADIUS_SU;
const TICK_SECONDS = FIXED_DT_SECONDS;
const { minX, maxX, minZ, maxZ } = ARENA_BOUNDS;

export interface Vector {
  x: number;
  z: number;
}

interface Obstacle {
  readonly x: number;
  readonly z: number;
  readonly touch: number;
  readonly space: number;
}

interface Mover {
  readonly rx: number;
  readonly rz: number;
  readonly vx: number;
  readonly vz: number;
  readonly touch: number;
}

interface Zone {
  readonly x: number;
  readonly z: number;
  readonly reach: number;
}

export interface Surroundings {
  readonly samples: readonly Obstacle[][];
  readonly chargers: Mover[];
  readonly projectiles: Mover[];
  readonly fields: Zone[];
}

function clamp(value: number, min: number, max: number): number {
  return value < min ? min : value > max ? max : value;
}

function velocity(current: number, previous: number): number {
  const speed = (current - previous) / TICK_SECONDS;
  return clamp(speed, -MAX_PREDICTED_SPEED_SU, MAX_PREDICTED_SPEED_SU);
}

function mover(
  world: Readonly<WorldSnapshot>,
  buffer: MovingEntityBuffer,
  slot: number,
): Mover {
  return {
    rx: world.hero.x - buffer.x[slot]!,
    rz: world.hero.z - buffer.z[slot]!,
    vx: velocity(buffer.x[slot]!, buffer.previousX[slot]!),
    vz: velocity(buffer.z[slot]!, buffer.previousZ[slot]!),
    touch: buffer.radius[slot]! + HERO_RADIUS,
  };
}

function scanEnemy(
  world: Readonly<WorldSnapshot>,
  slot: number,
  personalSpace: number,
  out: Surroundings,
): void {
  const { enemies, hero } = world;
  const dx = enemies.x[slot]! - hero.x;
  const dz = enemies.z[slot]! - hero.z;
  const nearby = NEARBY_SU + enemies.radius[slot]!;
  if (dx * dx + dz * dz >= nearby * nearby) return;
  const enemy = mover(world, enemies, slot);
  const kind = world.hostileKinds[enemies.kindIndex[slot]!]!;
  const space = Math.max(personalSpace, BOMBER_SPACE_SU[kind] ?? 0);
  SAMPLE_SECONDS.forEach((t, index) => {
    const x = enemies.x[slot]! + enemy.vx * t;
    const z = enemies.z[slot]! + enemy.vz * t;
    const reach = MOVE_SPEED * t + enemy.touch + space;
    const gx = x - hero.x;
    const gz = z - hero.z;
    if (gx * gx + gz * gz >= reach * reach) return;
    out.samples[index]!.push({ x, z, touch: enemy.touch, space });
  });
  const speed = enemy.vx * enemy.vx + enemy.vz * enemy.vz;
  if (speed >= CHARGE_SPEED_SU * CHARGE_SPEED_SU) out.chargers.push(enemy);
}

export function createSurroundingsScanner(
  personalSpace: number,
): (world: Readonly<WorldSnapshot>, hazards: Hazards) => Surroundings {
  const out: Surroundings = {
    samples: SAMPLE_SECONDS.map(() => []),
    chargers: [],
    projectiles: [],
    fields: [],
  };
  return (world, hazards) => {
    for (const sample of out.samples) sample.length = 0;
    out.chargers.length = 0;
    out.projectiles.length = 0;
    out.fields.length = 0;
    for (let slot = 0; slot < world.enemies.count; slot += 1) {
      scanEnemy(world, slot, personalSpace, out);
    }
    for (const slot of hazards.projectiles) {
      out.projectiles.push(mover(world, world.projectiles, slot));
    }
    const { fields } = world;
    for (let slot = 0; slot < fields.count; slot += 1) {
      if (fields.hostile[slot] !== 1) continue;
      const reach = fields.radius[slot]! + HERO_RADIUS + FIELD_MARGIN_SU;
      out.fields.push({ x: fields.x[slot]!, z: fields.z[slot]!, reach });
    }
    return out;
  };
}

export function walkX(
  world: Readonly<WorldSnapshot>,
  dir: Vector,
  t: number,
): number {
  return clamp(world.hero.x + dir.x * MOVE_SPEED * t, minX, maxX);
}

export function walkZ(
  world: Readonly<WorldSnapshot>,
  dir: Vector,
  t: number,
): number {
  return clamp(world.hero.z + dir.z * MOVE_SPEED * t, minZ, maxZ);
}

function obstacleDanger(obstacle: Obstacle, x: number, z: number): number {
  const dx = x - obstacle.x;
  const dz = z - obstacle.z;
  const gap = Math.sqrt(dx * dx + dz * dz) - obstacle.touch;
  if (gap >= obstacle.space) return 0;
  const closeness = Math.min(2, (obstacle.space - gap) / obstacle.space);
  const contact = gap <= 0 ? CONTACT_WEIGHT : 0;
  return closeness * closeness * CROWD_WEIGHT + contact;
}

export function crowdDanger(
  world: Readonly<WorldSnapshot>,
  around: Surroundings,
  dir: Vector,
): number {
  let danger = 0;
  for (let index = 0; index < SAMPLE_SECONDS.length; index += 1) {
    const x = walkX(world, dir, SAMPLE_SECONDS[index]!);
    const z = walkZ(world, dir, SAMPLE_SECONDS[index]!);
    for (const obstacle of around.samples[index]!) {
      danger += obstacleDanger(obstacle, x, z);
    }
  }
  return danger / SAMPLE_SECONDS.length;
}

function approachGap(target: Mover, dir: Vector): number {
  const vx = dir.x * MOVE_SPEED - target.vx;
  const vz = dir.z * MOVE_SPEED - target.vz;
  const squared = vx * vx + vz * vz;
  const closest =
    squared === 0 ? 0 : -(target.rx * vx + target.rz * vz) / squared;
  const t = clamp(closest, 0, APPROACH_HORIZON_SECONDS);
  const x = target.rx + vx * t;
  const z = target.rz + vz * t;
  return Math.sqrt(x * x + z * z) - target.touch;
}

export function movingDanger(around: Surroundings, dir: Vector): number {
  let danger = 0;
  for (const charger of around.chargers) {
    if (approachGap(charger, dir) < APPROACH_MARGIN_SU) {
      danger += CHARGE_WEIGHT;
    }
  }
  for (const projectile of around.projectiles) {
    if (approachGap(projectile, dir) < APPROACH_MARGIN_SU) {
      danger += PROJECTILE_WEIGHT;
    }
  }
  return danger;
}

export function fieldDanger(
  world: Readonly<WorldSnapshot>,
  around: Surroundings,
  dir: Vector,
): number {
  if (around.fields.length === 0) return 0;
  const x = walkX(world, dir, SAMPLE_SECONDS[1]);
  const z = walkZ(world, dir, SAMPLE_SECONDS[1]);
  let danger = 0;
  for (const field of around.fields) {
    const dx = x - field.x;
    const dz = z - field.z;
    const depth = field.reach - Math.sqrt(dx * dx + dz * dz);
    if (depth > 0) danger += FIELD_WEIGHT * (1 + depth / 100);
  }
  return danger;
}

export function wallDanger(
  world: Readonly<WorldSnapshot>,
  dir: Vector,
): number {
  const x = walkX(world, dir, SAMPLE_SECONDS[1]);
  const z = walkZ(world, dir, SAMPLE_SECONDS[1]);
  const gapX = Math.min(x - minX, maxX - x);
  const gapZ = Math.min(z - minZ, maxZ - z);
  const depthX = Math.max(0, 1 - gapX / WALL_DANGER_SU);
  const depthZ = Math.max(0, 1 - gapZ / WALL_DANGER_SU);
  return WALL_WEIGHT * (depthX + depthZ);
}
