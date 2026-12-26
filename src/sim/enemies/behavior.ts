import type { EnemyBehavior, SimContext } from "../definitions.ts";
import { resolveAttack } from "./delivery.ts";
import {
  advanceLunge,
  cancelLunge,
  CONTACT_COOLDOWN_SECONDS,
} from "./lunge.ts";
import {
  distanceToHero,
  isTouchingHero,
  moveAwayFromHero,
  reposition,
} from "./movement.ts";
import {
  ACTION,
  activeAttack,
  phaseOf,
  type HostileProfile,
} from "./profile.ts";
import { continueWindup, selectAttack, startAttack } from "./windup.ts";

function engage(
  ctx: SimContext,
  slot: number,
  profile: HostileProfile,
): void {
  const attack = selectAttack(ctx, slot, profile, distanceToHero(ctx, slot));
  if (attack >= 0 && startAttack(ctx, slot, profile, attack)) return;
  const { approachRange } = phaseOf(ctx, profile, slot);
  reposition(ctx, slot, profile, approachRange);
}

function act(ctx: SimContext, slot: number, profile: HostileProfile): void {
  const { enemies } = ctx;
  switch (enemies.behaviorState[slot]) {
    case ACTION.windup:
      continueWindup(ctx, slot, profile);
      return;
    case ACTION.retreat:
      if (enemies.actionSeconds[slot]! > 0) {
        moveAwayFromHero(ctx, slot);
        return;
      }
      enemies.behaviorState[slot] = ACTION.idle;
      break;
    case ACTION.recovery:
    case ACTION.transition:
      if (enemies.actionSeconds[slot]! > 0) return;
      enemies.behaviorState[slot] = ACTION.idle;
  }
  engage(ctx, slot, profile);
}

function breakCharge(
  ctx: SimContext,
  slot: number,
  profile: HostileProfile,
): void {
  const { enemies } = ctx;
  if (enemies.behaviorState[slot] !== ACTION.windup) return;
  if (enemies.lungeWindup[slot] !== 1) return;
  ctx.cancelTelegraphs(slot, true);
  enemies.windupSeconds[slot] = 0;
  enemies.marksPending[slot] = 0;
  enemies.behaviorState[slot] = ACTION.recovery;
  enemies.actionSeconds[slot] = activeAttack(
    ctx,
    profile,
    slot,
  ).recoverySeconds;
}

function touchHero(
  ctx: SimContext,
  slot: number,
  profile: HostileProfile,
): void {
  const { enemies } = ctx;
  if (enemies.behaviorState[slot] === ACTION.transition) return;
  if (enemies.contactCooldown[slot]! > 0) return;
  if (enemies.guardSeconds[slot]! > 0 || !isTouchingHero(ctx, slot)) return;
  const damage = enemies.damage[slot]! * profile.contactDamageMultiplier;
  if (ctx.damageHero(damage, slot)) {
    enemies.contactCooldown[slot] = CONTACT_COOLDOWN_SECONDS;
  }
}

export function createHostileBehavior(profile: HostileProfile): EnemyBehavior {
  return {
    update(ctx, slot) {
      if (ctx.enemies.behaviorState[slot] === ACTION.lunge) {
        advanceLunge(ctx, slot, profile);
        return;
      }
      act(ctx, slot, profile);
      touchHero(ctx, slot, profile);
    },
    onStunned(ctx, slot) {
      cancelLunge(ctx, slot);
      if (profile.stunBreaksCharge) breakCharge(ctx, slot, profile);
    },
    onTelegraphResolved(ctx, slot, x, z, facingRadians) {
      resolveAttack(ctx, slot, profile, x, z, facingRadians);
    },
  };
}
