import type { SimContext } from "../definitions.ts";
import { ACTION, type HostileProfile } from "./profile.ts";

export function enterBossPhase(
  ctx: SimContext,
  slot: number,
  profile: HostileProfile,
  phaseIndex: number,
  previousPhaseIndex: number,
): void {
  const { enemies } = ctx;
  const next = profile.phases[phaseIndex]!;
  const previous = profile.phases[previousPhaseIndex]!;
  ctx.cancelTelegraphs(slot);
  enemies.windupSeconds[slot] = 0;
  enemies.marksPlaced[slot] = 0;
  enemies.marksPending[slot] = 0;
  enemies.speed[slot]! *=
    next.moveSpeedMultiplier / previous.moveSpeedMultiplier;
  enemies.buffer.elementIndex[slot] = next.elementIndex;
  enemies.behaviorState[slot] = ACTION.transition;
  enemies.actionSeconds[slot] = next.transitionSeconds;
}
