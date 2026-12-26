import {
  AOE_NARROW_RADIUS,
  AOE_WIDE_RADIUS,
  FALLOFF_FULL_DAMAGE_TARGETS,
  FALLOFF_MIN_MULTIPLIER,
  FALLOFF_SLOPE,
  type FalloffOrder,
  type FalloffResult,
} from "../contracts/combat.ts";
import { MAX_ACTIVE_ENEMIES } from "../contracts/constants.ts";
import type { SkillTag } from "../contracts/skills.ts";

export type TargetingShape = "narrow" | "medium" | "wide" | "sequence";

export function falloffOrder(tags: readonly SkillTag[]): FalloffOrder {
  return tags.includes("chain") || tags.includes("pierce")
    ? "hitSequence"
    : "distance";
}

export function targetingShape(
  aoeRadius: number | null,
  tags: readonly SkillTag[],
): TargetingShape {
  if (falloffOrder(tags) === "hitSequence") return "sequence";
  if (aoeRadius === null || aoeRadius < AOE_NARROW_RADIUS) return "narrow";
  return aoeRadius > AOE_WIDE_RADIUS ? "wide" : "medium";
}

export function falloffMultiplier(rank: number): number {
  if (rank <= FALLOFF_FULL_DAMAGE_TARGETS) return 1;
  const excess = rank - FALLOFF_FULL_DAMAGE_TARGETS;
  return Math.max(FALLOFF_MIN_MULTIPLIER, 1 / (1 + FALLOFF_SLOPE * excess));
}

export interface FalloffScratch {
  readonly result: FalloffResult;
  readonly distancesSq: Float64Array;
}

export function createFalloffScratch(
  capacity: number = MAX_ACTIVE_ENEMIES,
): FalloffScratch {
  return {
    result: {
      count: 0,
      targetIds: new Uint32Array(capacity),
      multipliers: new Float32Array(capacity),
    },
    distancesSq: new Float64Array(capacity),
  };
}

function insertByDistanceThenId(
  scratch: FalloffScratch,
  size: number,
  targetId: number,
  distanceSq: number,
): void {
  const { distancesSq } = scratch;
  const { targetIds } = scratch.result;
  let slot = size;
  while (slot > 0) {
    const previousDistanceSq = distancesSq[slot - 1]!;
    const previousId = targetIds[slot - 1]!;
    if (
      previousDistanceSq < distanceSq ||
      (previousDistanceSq === distanceSq && previousId < targetId)
    ) {
      break;
    }
    distancesSq[slot] = previousDistanceSq;
    targetIds[slot] = previousId;
    slot -= 1;
  }
  distancesSq[slot] = distanceSq;
  targetIds[slot] = targetId;
}

export function resolveFalloff(
  scratch: FalloffScratch,
  shape: TargetingShape,
  targetIds: ArrayLike<number>,
  distancesSq: ArrayLike<number>,
  count: number,
): FalloffResult {
  const { result } = scratch;
  if (count > result.targetIds.length) {
    throw new RangeError(`Falloff scratch is too small for ${count} targets`);
  }
  for (let index = 0; index < count; index += 1) {
    if (shape === "sequence") {
      result.targetIds[index] = targetIds[index]!;
    } else {
      insertByDistanceThenId(
        scratch,
        index,
        targetIds[index]!,
        distancesSq[index]!,
      );
    }
    result.multipliers[index] =
      shape === "narrow" ? 1 : falloffMultiplier(index + 1);
  }
  result.count = count;
  return result;
}
