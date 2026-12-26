import {
  FIXED_DT_SECONDS,
  TELEGRAPH_KINDS,
  type WorldSnapshot,
} from "../../src/contracts/index.ts";
import { HERO_RADIUS_SU } from "../../src/sim/index.ts";

const TELEGRAPH_REACH_SU = HERO_RADIUS_SU + 18;
const RING_CORE_REACH_SU = HERO_RADIUS_SU + 4;
const CONE_MARGIN_RADIANS = 0.15;
const DEFAULT_WARNING_SECONDS = 0.8;
const UINT32_RANGE = 0x1_0000_0000;
const TELEGRAPH_SALT = 0x7e1e;
const PROJECTILE_SALT = 0x51ad;

export interface Awareness {
  readonly seed: number;
  readonly dodgeRate: number;
}

export interface Hazards {
  readonly telegraphs: number[];
  readonly secondsLeft: number[];
  readonly projectiles: number[];
}

function notices(awareness: Awareness, salt: number, uid: number): boolean {
  let hash = awareness.seed ^ salt ^ Math.imul(uid, 0x9e3779b1);
  hash = Math.imul(hash ^ (hash >>> 16), 0x85ebca6b);
  hash = Math.imul(hash ^ (hash >>> 13), 0xc2b2ae35);
  const roll = ((hash ^ (hash >>> 16)) >>> 0) / UINT32_RANGE;
  return roll < awareness.dodgeRate;
}

export function createHazardScanner(
  awareness: Awareness,
): (world: Readonly<WorldSnapshot>) => Hazards {
  const progressByUid = new Map<number, number>();
  const hazards: Hazards = {
    telegraphs: [],
    secondsLeft: [],
    projectiles: [],
  };
  const secondsLeft = (uid: number, progress: number): number => {
    const step = progress - (progressByUid.get(uid) ?? progress);
    progressByUid.set(uid, progress);
    if (step <= 0) return (1 - progress) * DEFAULT_WARNING_SECONDS;
    return ((1 - progress) / step) * FIXED_DT_SECONDS;
  };
  return (world) => {
    const { telegraphs, projectiles } = world;
    hazards.telegraphs.length = 0;
    hazards.secondsLeft.length = 0;
    hazards.projectiles.length = 0;
    for (let slot = 0; slot < telegraphs.count; slot += 1) {
      const uid = telegraphs.uid[slot]!;
      if (!notices(awareness, TELEGRAPH_SALT, uid)) continue;
      hazards.telegraphs.push(slot);
      hazards.secondsLeft.push(secondsLeft(uid, telegraphs.progress[slot]!));
    }
    for (let slot = 0; slot < projectiles.count; slot += 1) {
      if (projectiles.hostile[slot] !== 1) continue;
      const uid = projectiles.uid[slot]!;
      if (notices(awareness, PROJECTILE_SALT, uid)) {
        hazards.projectiles.push(slot);
      }
    }
    return hazards;
  };
}

function lineDepth(
  along: number,
  lateral: number,
  length: number,
  halfWidth: number,
): number {
  return Math.min(
    halfWidth + TELEGRAPH_REACH_SU - lateral,
    along + TELEGRAPH_REACH_SU,
    length + TELEGRAPH_REACH_SU - along,
  );
}

function coneDepth(
  along: number,
  lateral: number,
  radius: number,
  halfAngle: number,
): number {
  const distance = Math.hypot(along, lateral);
  const arc = halfAngle + CONE_MARGIN_RADIANS - Math.atan2(lateral, along);
  return Math.min(
    radius + TELEGRAPH_REACH_SU - distance,
    arc * Math.max(distance, TELEGRAPH_REACH_SU),
  );
}

export function telegraphDepth(
  world: Readonly<WorldSnapshot>,
  slot: number,
  x: number,
  z: number,
): number {
  const { telegraphs } = world;
  const dx = x - telegraphs.x[slot]!;
  const dz = z - telegraphs.z[slot]!;
  const a = telegraphs.extentA[slot]!;
  const b = telegraphs.extentB[slot]!;
  const facing = telegraphs.facingRadians[slot]!;
  const along = dx * Math.cos(facing) + dz * Math.sin(facing);
  const lateral = Math.abs(dz * Math.cos(facing) - dx * Math.sin(facing));
  const distance = Math.hypot(dx, dz);
  switch (TELEGRAPH_KINDS[telegraphs.shapeIndex[slot]!]!) {
    case "circle":
      return a + TELEGRAPH_REACH_SU - distance;
    case "ring":
      return Math.min(
        distance - (a - RING_CORE_REACH_SU),
        b + TELEGRAPH_REACH_SU - distance,
      );
    case "line":
      return lineDepth(along, lateral, a, b);
    case "cone":
      return coneDepth(along, lateral, a, b);
  }
}
