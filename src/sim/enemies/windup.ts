import type { TelegraphShape } from "../../contracts/combat.ts";
import type { HostileAttackSpec } from "../../data/schema.ts";
import type { SimContext, TelegraphRequest } from "../definitions.ts";
import { MAX_HOSTILE_ATTACKS } from "../pools/enemyPool.ts";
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

function writeShape(request: TelegraphRequest, shape: TelegraphShape): void {
  request.shape = shape.kind;
  switch (shape.kind) {
    case "circle":
      request.extentA = shape.radius;
      request.extentB = 0;
      return;
    case "ring":
      request.extentA = shape.innerRadius;
      request.extentB = shape.outerRadius;
      return;
    case "cone":
      request.extentA = shape.radius;
      request.extentB = shape.halfAngleRadians;
      return;
    case "line":
      request.extentA = shape.length;
      request.extentB = shape.halfWidth;
  }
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
  attack: HostileAttackSpec,
): boolean {
  const { x, z, facingRadians } = ctx.enemies.buffer;
  const request = ctx.telegraphRequest;
  const targeted = attack.telegraph.anchor === "target";
  request.x = targeted ? ctx.hero.x : x[slot]!;
  request.z = targeted ? ctx.hero.z : z[slot]!;
  request.facingRadians = facingRadians[slot]!;
  writeShape(request, attack.telegraph.shape);
  request.durationSeconds = attack.telegraph.durationSeconds;
  request.damage = strikeDamage(ctx.enemies.damage[slot]!, attack);
  request.requiresSource = true;
  return ctx.spawnTelegraph(slot) >= 0;
}

export function startAttack(
  ctx: SimContext,
  slot: number,
  profile: HostileProfile,
  index: number,
): boolean {
  const { enemies } = ctx;
  const attack = profile.attacks[index]!;
  faceHero(ctx, slot);
  if (!placeMark(ctx, slot, attack)) return false;
  enemies.behaviorState[slot] = ACTION.windup;
  enemies.actionAttack[slot] = index;
  enemies.lungeWindup[slot] = attack.delivery.kind === "lunge" ? 1 : 0;
  enemies.marksPlaced[slot] = 1;
  enemies.marksPending[slot] = 1;
  enemies.actionSeconds[slot] = attack.telegraph.staggerSeconds;
  enemies.cooldownsByAttack[slot * MAX_HOSTILE_ATTACKS + index] =
    attack.cooldownSeconds *
    phaseOf(ctx, profile, slot).cooldownMultiplier;
  return true;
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
  if (placeMark(ctx, slot, attack)) enemies.marksPending[slot]! += 1;
  enemies.marksPlaced[slot]! += 1;
  enemies.actionSeconds[slot] = attack.telegraph.staggerSeconds;
}
