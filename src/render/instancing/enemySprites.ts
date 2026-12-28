import { ENTITY_FLAGS } from "../../contracts/index.ts";
import type { EnemyBuffer } from "../../contracts/index.ts";
import { ANIMATION, loopFrame, onceFrame } from "../sprites/spriteAnimations.ts";
import type { AnimationClock } from "./animationClock.ts";

const PHASE_SECONDS_PER_UID = 0.137;
const MOVING_THRESHOLD_SU = 0.01;

export function isMoving(enemies: EnemyBuffer, index: number): boolean {
  if ((enemies.flags[index]! & ENTITY_FLAGS.stunned) !== 0) return false;
  const deltaX = enemies.x[index]! - enemies.previousX[index]!;
  const deltaZ = enemies.z[index]! - enemies.previousZ[index]!;
  return (
    deltaX * deltaX + deltaZ * deltaZ >
    MOVING_THRESHOLD_SU * MOVING_THRESHOLD_SU
  );
}

export function enemyAnimation(enemies: EnemyBuffer, index: number): number {
  const flags = enemies.flags[index]!;
  if ((flags & ENTITY_FLAGS.stunned) !== 0) return ANIMATION.idle;
  if ((flags & ENTITY_FLAGS.windup) !== 0) return ANIMATION.attack;
  if ((flags & ENTITY_FLAGS.recentlyHit) !== 0) return ANIMATION.hit;
  return isMoving(enemies, index) ? ANIMATION.run : ANIMATION.idle;
}

export function enemyFrame(
  enemies: EnemyBuffer,
  index: number,
  animation: number,
  seconds: number,
  clock: AnimationClock,
): number {
  const uid = enemies.uid[index]!;
  const elapsed = clock.elapsed(index, uid, animation, seconds);
  if ((enemies.flags[index]! & ENTITY_FLAGS.stunned) !== 0) return 0;
  if (animation === ANIMATION.idle || animation === ANIMATION.run) {
    return loopFrame(animation, seconds + uid * PHASE_SECONDS_PER_UID);
  }
  return onceFrame(animation, elapsed);
}
