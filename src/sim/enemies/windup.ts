import type { HostileAttackSpec } from "../../data/schema.ts";
import { attackCooldownScale } from "../affixes.ts";
import { writeTelegraphShape } from "../combat/spawns.ts";
import type { SimContext } from "../definitions.ts";
import { MAX_HOSTILE_ATTACKS } from "../pools/enemyPool.ts";
import { lockPartnerBodies } from "./bodies.ts";
import { faceHero } from "./movement.ts";
import {
  ACTION,
  activeAttack,
  phaseOf,
  type HostileProfile,
} from "./profile.ts";
import { livingSummons, MAX_LIVING_SUMMONS } from "./summons.ts";

function isReady(
  ctx: SimContext,
  slot: number,
  attack: HostileAttackSpec,
  index: number,
  distance: number,
): boolean {
  const cooldown =
    ctx.enemies.cooldownsByAttack[slot * MAX_HOSTILE_ATTACKS + index]!;
  if (cooldown > 0 || distance > attack.range) return false;
  const lunges = attack.delivery.kind === "lunge";
  if (lunges && ctx.enemies.affixWindupSeconds[slot]! > 0) return false;
  return (
    attack.delivery.kind !== "summon" ||
    livingSummons(ctx, slot) < MAX_LIVING_SUMMONS
  );
}

export function selectAttack(
  ctx: SimContext,
  slot: number,
  profile: HostileProfile,
  distance: number,
): number {
  if (ctx.enemies.guardSeconds[slot]! > 0) return -1;
  const { attackIndices } = phaseOf(ctx, profile, slot);
  for (let order = 0; order < attackIndices.length; order += 1) {
    const index = attackIndices[order]!;
    if (isReady(ctx, slot, profile.attacks[index]!, index, distance)) {
      return index;
    }
  }
  return -1;
}

function strikeDamage(base: number, attack: HostileAttackSpec): number {
  switch (attack.delivery.kind) {
    case "impact":
    case "field":
    case "selfDestruct":
      return base * attack.damageMultiplier;
    case "lunge":
    case "projectiles":
    case "summon":
    case "guard":
      return 0;
  }
}

function placeMark(
  ctx: SimContext,
  slot: number,
  profile: HostileProfile,
  attack: HostileAttackSpec,
): boolean {
  const { x, z, facingRadians } = ctx.enemies.buffer;
  const request = ctx.telegraphRequest;
  const targeted = attack.telegraph.anchor === "target";
  request.x = targeted ? ctx.hero.x : x[slot]!;
  request.z = targeted ? ctx.hero.z : z[slot]!;
  request.facingRadians = facingRadians[slot]!;
  writeTelegraphShape(request, attack.telegraph.shape);
  request.durationSeconds = attack.telegraph.durationSeconds;
  request.damage = strikeDamage(ctx.enemies.damage[slot]!, attack);
  request.requiresSource = true;
  if (ctx.spawnTelegraph(slot) < 0) return false;
  if (profile.bodies.length > 1) lockPartnerBodies(ctx, slot);
  return true;
}

export function startAttack(
  ctx: SimContext,
  slot: number,
  profile: HostileProfile,
  index: number,
): boolean {
  const { enemies } = ctx;
  if (enemies.markLockSeconds[slot]! > 0) return false;
  const attack = profile.attacks[index]!;
  faceHero(ctx, slot);
  if (!placeMark(ctx, slot, profile, attack)) return false;
  enemies.behaviorState[slot] = ACTION.windup;
  enemies.actionAttack[slot] = index;
  enemies.lungeWindup[slot] = attack.delivery.kind === "lunge" ? 1 : 0;
  enemies.marksPlaced[slot] = 1;
  enemies.marksPending[slot] = 1;
  enemies.actionSeconds[slot] = attack.telegraph.staggerSeconds;
  enemies.cooldownsByAttack[slot * MAX_HOSTILE_ATTACKS + index] =
    attack.cooldownSeconds *
    phaseOf(ctx, profile, slot).cooldownMultiplier *
    enrageCooldownScale(ctx, slot, profile) *
    attackCooldownScale(enemies, slot);
  return true;
}

function enrageCooldownScale(
  ctx: SimContext,
  slot: number,
  profile: HostileProfile,
): number {
  if (ctx.enemies.enraged[slot] === 0) return 1;
  return profile.partnerEnrage?.cooldownMultiplier ?? 1;
}

export function finishWindupIfSpent(
  ctx: SimContext,
  slot: number,
  attack: HostileAttackSpec,
): void {
  const { enemies } = ctx;
  if (enemies.behaviorState[slot] !== ACTION.windup) return;
  if (enemies.marksPlaced[slot]! < attack.telegraph.count) return;
  if (enemies.marksPending[slot]! > 0) return;
  enemies.behaviorState[slot] = ACTION.recovery;
  enemies.actionSeconds[slot] = attack.recoverySeconds;
}

export function continueWindup(
  ctx: SimContext,
  slot: number,
  profile: HostileProfile,
): void {
  const { enemies } = ctx;
  const attack = activeAttack(ctx, profile, slot);
  if (enemies.marksPlaced[slot]! >= attack.telegraph.count) {
    finishWindupIfSpent(ctx, slot, attack);
    return;
  }
  if (enemies.actionSeconds[slot]! > 0) return;
  if (enemies.markLockSeconds[slot]! > 0) return;
  if (placeMark(ctx, slot, profile, attack)) enemies.marksPending[slot]! += 1;
  enemies.marksPlaced[slot]! += 1;
  enemies.actionSeconds[slot] = attack.telegraph.staggerSeconds;
}
