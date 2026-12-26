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
  reposition,
} from "./movement.ts";
import { ACTION, phaseOf, type HostileProfile } from "./profile.ts";
import { continueWindup, selectAttack, startAttack } from "./windup.ts";

function engage(
  ctx: SimContext,
  slot: number,
  profile: HostileProfile,
): void {
  const attack = selectAttack(ctx, slot, profile, distanceToHero(ctx, slot));
  if (attack >= 0 && startAttack(ctx, slot, profile, attack)) return;
  const { approachRange } = phaseOf(ctx, profile, slot);
  reposition(ctx, slot, profile.preferredDistance, approachRange);
}

function act(ctx: SimContext, slot: number, profile: HostileProfile): void {
  const { enemies } = ctx;
  switch (enemies.behaviorState[slot]) {
    case ACTION.windup:
      continueWindup(ctx, slot, profile);
      return;
    case ACTION.recovery:
    case ACTION.transition:
      if (enemies.actionSeconds[slot]! > 0) return;
      enemies.behaviorState[slot] = ACTION.idle;
  }
  engage(ctx, slot, profile);
}

function touchHero(
  ctx: SimContext,
  slot: number,
  profile: HostileProfile,
): void {
  const { enemies } = ctx;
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
    onStunned: cancelLunge,
    onTelegraphResolved(ctx, slot, x, z, facingRadians) {
      resolveAttack(ctx, slot, profile, x, z, facingRadians);
    },
  };
}
