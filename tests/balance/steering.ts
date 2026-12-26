import {
  HERO_BASE_STATS,
  type WorldSnapshot,
} from "../../src/contracts/index.ts";
import { telegraphDepth, type Hazards } from "./hazards.ts";
import {
  createSurroundingsScanner,
  crowdDanger,
  fieldDanger,
  movingDanger,
  walkX,
  walkZ,
  wallDanger,
  type Surroundings,
  type Vector,
} from "./surroundings.ts";

const HEADING_COUNT = 16;
const MAX_LOOKAHEAD_SECONDS = 0.6;
const MIN_LOOKAHEAD_SECONDS = 0.1;
const PREFERENCE_WEIGHT = 3;
const MOMENTUM_WEIGHT = 2.5;
const TELEGRAPH_WEIGHT = 12;
const DASH_REACTION_SECONDS = 0.1;
const CORNERED_DANGER = 4;
const MOVE_SPEED = HERO_BASE_STATS.moveSpeed;
const DASH_DISTANCE = HERO_BASE_STATS.dashDistance;

export interface Steering {
  readonly move: Vector;
  dash: boolean;
}

const HEADINGS: readonly Vector[] = Array.from(
  { length: HEADING_COUNT },
  (_, index) => {
    const angle = (index / HEADING_COUNT) * Math.PI * 2;
    return { x: Math.cos(angle), z: Math.sin(angle) };
  },
);
const STAND: Vector = { x: 0, z: 0 };

function depthPenalty(depth: number): number {
  return depth > 0 ? TELEGRAPH_WEIGHT * (1 + depth / 100) : 0;
}

function telegraphDanger(
  world: Readonly<WorldSnapshot>,
  hazards: Hazards,
  dir: Vector,
): number {
  let danger = 0;
  for (let index = 0; index < hazards.telegraphs.length; index += 1) {
    const slot = hazards.telegraphs[index]!;
    const t = Math.max(
      MIN_LOOKAHEAD_SECONDS,
      Math.min(MAX_LOOKAHEAD_SECONDS, hazards.secondsLeft[index]!),
    );
    const x = walkX(world, dir, t);
    const z = walkZ(world, dir, t);
    danger += depthPenalty(telegraphDepth(world, slot, x, z));
  }
  return danger;
}

function dashDanger(
  world: Readonly<WorldSnapshot>,
  hazards: Hazards,
  around: Surroundings,
  dir: Vector,
): number {
  const x = world.hero.x + dir.x * DASH_DISTANCE;
  const z = world.hero.z + dir.z * DASH_DISTANCE;
  let danger = wallDanger(world, dir) + crowdDanger(world, around, dir);
  for (const slot of hazards.telegraphs) {
    danger += depthPenalty(telegraphDepth(world, slot, x, z));
  }
  return danger;
}

function isCaughtByTelegraph(
  world: Readonly<WorldSnapshot>,
  hazards: Hazards,
): boolean {
  const { hero } = world;
  return hazards.telegraphs.some((slot, index) => {
    const depth = telegraphDepth(world, slot, hero.x, hero.z);
    if (depth <= 0) return false;
    const escape = depth / MOVE_SPEED + DASH_REACTION_SECONDS;
    return hazards.secondsLeft[index]! < escape;
  });
}

export function createSteering(
  personalSpace: number,
): (
  world: Readonly<WorldSnapshot>,
  hazards: Hazards,
  desired: Vector,
) => Steering {
  const scan = createSurroundingsScanner(personalSpace);
  const steering: Steering = { move: { x: 0, z: 0 }, dash: false };
  const pick = (score: (dir: Vector) => number, first: Vector): number => {
    let best = first;
    let bestScore = score(first);
    for (const heading of HEADINGS) {
      const value = score(heading);
      if (value >= bestScore) continue;
      best = heading;
      bestScore = value;
    }
    steering.move.x = best.x;
    steering.move.z = best.z;
    return bestScore;
  };
  return (world, hazards, desired) => {
    const around = scan(world, hazards);
    const { x: lastX, z: lastZ } = steering.move;
    const walkDanger = (dir: Vector): number =>
      crowdDanger(world, around, dir) +
      movingDanger(around, dir) +
      telegraphDanger(world, hazards, dir) +
      fieldDanger(world, around, dir) +
      wallDanger(world, dir) -
      PREFERENCE_WEIGHT * (dir.x * desired.x + dir.z * desired.z) -
      MOMENTUM_WEIGHT * (dir.x * lastX + dir.z * lastZ);
    const bestScore = pick(walkDanger, STAND);
    const ready = world.hero.dashCooldownSeconds <= 0;
    steering.dash =
      ready &&
      (bestScore > CORNERED_DANGER || isCaughtByTelegraph(world, hazards));
    if (steering.dash) {
      pick((dir) => dashDanger(world, hazards, around, dir), HEADINGS[0]!);
    }
    return steering;
  };
}
