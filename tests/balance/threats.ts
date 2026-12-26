import { TELEGRAPH_KINDS, type WorldSnapshot } from "../../src/contracts/index.ts";
import { HERO_RADIUS_SU } from "../../src/sim/index.ts";

const PROJECTILE_ALERT_SU = 170;
const PROJECTILE_MARGIN_SU = 14;
const TELEGRAPH_MARGIN_SU = 30;
const CONE_MARGIN_RADIANS = 0.15;
const FIELD_MARGIN_SU = 20;
const UINT32_RANGE = 0x1_0000_0000;
const TELEGRAPH_SALT = 0x7e1e;
const PROJECTILE_SALT = 0x51ad;

export interface Vector {
  x: number;
  z: number;
}

export interface Awareness {
  readonly seed: number;
  readonly dodgeRate: number;
}

function notices(awareness: Awareness, salt: number, uid: number): boolean {
  let hash = awareness.seed ^ salt ^ Math.imul(uid, 0x9e3779b1);
  hash = Math.imul(hash ^ (hash >>> 16), 0x85ebca6b);
  hash = Math.imul(hash ^ (hash >>> 13), 0xc2b2ae35);
  const roll = ((hash ^ (hash >>> 16)) >>> 0) / UINT32_RANGE;
  return roll < awareness.dodgeRate;
}

function addAway(out: Vector, dx: number, dz: number): void {
  const length = Math.sqrt(dx * dx + dz * dz);
  if (length === 0) {
    out.x += 1;
    return;
  }
  out.x += dx / length;
  out.z += dz / length;
}

function addSidestep(
  out: Vector,
  dx: number,
  dz: number,
  facing: number,
): void {
  const acrossX = -Math.sin(facing);
  const acrossZ = Math.cos(facing);
  const side = dx * acrossX + dz * acrossZ >= 0 ? 1 : -1;
  out.x += acrossX * side;
  out.z += acrossZ * side;
}

function isInsideDirected(
  dx: number,
  dz: number,
  facing: number,
  shape: "line" | "cone",
  extentA: number,
  extentB: number,
): boolean {
  const headingX = Math.cos(facing);
  const headingZ = Math.sin(facing);
  const along = dx * headingX + dz * headingZ;
  const lateral = Math.abs(dz * headingX - dx * headingZ);
  if (shape === "line") {
    return (
      along >= -HERO_RADIUS_SU &&
      along <= extentA + HERO_RADIUS_SU &&
      lateral <= extentB + HERO_RADIUS_SU + TELEGRAPH_MARGIN_SU
    );
  }
  return (
    Math.hypot(dx, dz) <= extentA + HERO_RADIUS_SU &&
    Math.atan2(lateral, along) <= extentB + CONE_MARGIN_RADIANS
  );
}

function dodgeTelegraph(
  world: Readonly<WorldSnapshot>,
  slot: number,
  out: Vector,
): boolean {
  const { telegraphs, hero } = world;
  const dx = hero.x - telegraphs.x[slot]!;
  const dz = hero.z - telegraphs.z[slot]!;
  const distance = Math.sqrt(dx * dx + dz * dz);
  const inner = telegraphs.extentA[slot]!;
  const outer = telegraphs.extentB[slot]!;
  const facing = telegraphs.facingRadians[slot]!;
  const shape = TELEGRAPH_KINDS[telegraphs.shapeIndex[slot]!]!;
  if (shape === "ring") {
    const inside =
      distance >= inner - HERO_RADIUS_SU && distance <= outer + HERO_RADIUS_SU;
    const sign = distance < (inner + outer) / 2 ? -1 : 1;
    if (inside) addAway(out, dx * sign, dz * sign);
    return inside;
  }
  if (shape === "circle") {
    const inside = distance <= inner + HERO_RADIUS_SU + TELEGRAPH_MARGIN_SU;
    if (inside) addAway(out, dx, dz);
    return inside;
  }
  const inside = isInsideDirected(dx, dz, facing, shape, inner, outer);
  if (inside) addSidestep(out, dx, dz, facing);
  return inside;
}

export function dodgeTelegraphs(
  world: Readonly<WorldSnapshot>,
  awareness: Awareness,
  out: Vector,
): boolean {
  const { telegraphs } = world;
  let threatened = false;
  for (let slot = 0; slot < telegraphs.count; slot += 1) {
    if (!notices(awareness, TELEGRAPH_SALT, telegraphs.uid[slot]!)) continue;
    if (dodgeTelegraph(world, slot, out)) threatened = true;
  }
  return threatened;
}

function isOnCollisionCourse(
  world: Readonly<WorldSnapshot>,
  slot: number,
): boolean {
  const { projectiles, hero } = world;
  const dx = hero.x - projectiles.x[slot]!;
  const dz = hero.z - projectiles.z[slot]!;
  if (dx * dx + dz * dz > PROJECTILE_ALERT_SU ** 2) return false;
  const facing = projectiles.facingRadians[slot]!;
  const headingX = Math.cos(facing);
  const headingZ = Math.sin(facing);
  const lateral = Math.abs(dz * headingX - dx * headingZ);
  const reach =
    projectiles.radius[slot]! + HERO_RADIUS_SU + PROJECTILE_MARGIN_SU;
  return dx * headingX + dz * headingZ > 0 && lateral <= reach;
}

export function avoidProjectiles(
  world: Readonly<WorldSnapshot>,
  awareness: Awareness,
  out: Vector,
): void {
  const { projectiles, hero } = world;
  for (let slot = 0; slot < projectiles.count; slot += 1) {
    if (projectiles.hostile[slot] !== 1) continue;
    if (!isOnCollisionCourse(world, slot)) continue;
    if (!notices(awareness, PROJECTILE_SALT, projectiles.uid[slot]!)) continue;
    const dx = hero.x - projectiles.x[slot]!;
    const dz = hero.z - projectiles.z[slot]!;
    addSidestep(out, dx, dz, projectiles.facingRadians[slot]!);
  }
}

export function avoidFields(
  world: Readonly<WorldSnapshot>,
  out: Vector,
): void {
  const { fields, hero } = world;
  for (let slot = 0; slot < fields.count; slot += 1) {
    if (fields.hostile[slot] !== 1) continue;
    const dx = hero.x - fields.x[slot]!;
    const dz = hero.z - fields.z[slot]!;
    const reach = fields.radius[slot]! + FIELD_MARGIN_SU;
    if (dx * dx + dz * dz > reach * reach) continue;
    addAway(out, dx, dz);
  }
}
