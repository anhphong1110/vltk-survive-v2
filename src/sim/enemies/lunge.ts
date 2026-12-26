import { clampX, clampZ } from "../combat/spawns.ts";
import type { SimContext } from "../definitions.ts";
import { isTouchingHero } from "./movement.ts";
import { ACTION, activeAttack, type HostileProfile } from "./profile.ts";

export const CONTACT_COOLDOWN_SECONDS = 1;

export function startLunge(
  ctx: SimContext,
  slot: number,
  distance: number,
  facingRadians: number,
): void {
  const { enemies } = ctx;
  if (enemies.stunSeconds[slot]! > 0) return;
  enemies.behaviorState[slot] = ACTION.lunge;
  enemies.lungeRemaining[slot] = distance;
  enemies.lungeConnected[slot] = 0;
  enemies.buffer.facingRadians[slot] = facingRadians;
}

export function advanceLunge(
  ctx: SimContext,
  slot: number,
  profile: HostileProfile,
): void {
  const { enemies } = ctx;
  const attack = activeAttack(ctx, profile, slot);
  if (attack.delivery.kind !== "lunge") return;
  const { x, z, facingRadians } = enemies.buffer;
  const step = Math.min(
    enemies.lungeRemaining[slot]!,
    attack.delivery.speed * ctx.dt,
  );
  x[slot] = clampX(x[slot]! + Math.cos(facingRadians[slot]!) * step);
  z[slot] = clampZ(z[slot]! + Math.sin(facingRadians[slot]!) * step);
  enemies.lungeRemaining[slot] = enemies.lungeRemaining[slot]! - step;
  if (
    enemies.lungeConnected[slot] === 0 &&
    isTouchingHero(ctx, slot) &&
    ctx.damageHero(enemies.damage[slot]! * attack.damageMultiplier, slot)
  ) {
    enemies.lungeConnected[slot] = 1;
  }
  if (enemies.lungeRemaining[slot]! > 0) return;
  enemies.behaviorState[slot] = ACTION.idle;
  enemies.stunSeconds[slot] = Math.max(
    enemies.stunSeconds[slot]!,
    attack.recoverySeconds,
  );
  enemies.contactCooldown[slot] = CONTACT_COOLDOWN_SECONDS;
}

export function cancelLunge(ctx: SimContext, slot: number): void {
  if (ctx.enemies.behaviorState[slot] === ACTION.lunge) {
    ctx.enemies.behaviorState[slot] = ACTION.idle;
  }
}
