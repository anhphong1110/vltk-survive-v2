import type { EnemyBehavior, SimContext } from "../definitions.ts";
import { createHostileBehavior } from "./behavior.ts";
import { assignBody, enragePartners } from "./bodies.ts";
import { ACTION, type HostileProfile } from "./profile.ts";

export function createBossBehavior(profile: HostileProfile): EnemyBehavior {
  return {
    ...createHostileBehavior(profile),
    onSpawn(ctx, slot) {
      assignBody(ctx, slot, profile);
    },
    onDeath(ctx, slot) {
      if (profile.partnerEnrage !== null) {
        enragePartners(ctx, slot, profile.partnerEnrage);
      }
    },
  };
}

export function enterBossPhase(
  ctx: SimContext,
  slot: number,
  profile: HostileProfile,
  phaseIndex: number,
  previousPhaseIndex: number,
): void {
  const { enemies } = ctx;
  const phases = profile.bodies[enemies.bodyIndex[slot]!]!;
  const next = phases[phaseIndex]!;
  const previous = phases[previousPhaseIndex]!;
  ctx.cancelTelegraphs(slot);
  if (next.transitionDamageCapPct > 0) {
    enemies.transitionCapRemaining[slot] =
      enemies.maxHp[slot]! * next.transitionDamageCapPct;
    enemies.transitionCapSeconds[slot] = next.transitionSeconds;
  }
  enemies.windupSeconds[slot] = 0;
  enemies.marksPlaced[slot] = 0;
  enemies.marksPending[slot] = 0;
  enemies.speed[slot]! *=
    next.moveSpeedMultiplier / previous.moveSpeedMultiplier;
  enemies.buffer.elementIndex[slot] = next.elementIndex;
  enemies.behaviorState[slot] = ACTION.transition;
  enemies.actionSeconds[slot] = next.transitionSeconds;
}
