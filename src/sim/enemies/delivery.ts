import type {
  GroundFieldSpec,
  HostileAttackSpec,
  HostileDelivery,
} from "../../data/schema.ts";
import type { SimContext } from "../definitions.ts";
import { startLunge } from "./lunge.ts";
import { ACTION, activeAttack, type HostileProfile } from "./profile.ts";
import { summonMinions } from "./summons.ts";
import { finishWindupIfSpent } from "./windup.ts";

export const HOSTILE_PROJECTILE_BUDGET = 40;

type FanDelivery = Extract<HostileDelivery, { kind: "projectiles" }>;

function liveHostileProjectiles(ctx: SimContext): number {
  const { hostile } = ctx.projectiles.buffer;
  let live = 0;
  for (let slot = 0; slot < ctx.projectiles.count; slot += 1) {
    live += hostile[slot]!;
  }
  return live;
}

function fireFan(
  ctx: SimContext,
  slot: number,
  delivery: FanDelivery,
  damage: number,
  x: number,
  z: number,
  facingRadians: number,
): void {
  const { count, spreadRadians } = delivery;
  const room = HOSTILE_PROJECTILE_BUDGET - liveHostileProjectiles(ctx);
  const shots = Math.max(0, Math.min(count, room));
  const first = Math.floor((count - shots) / 2);
  const gap = count > 1 ? spreadRadians / (count - 1) : 0;
  const start = count > 1 ? facingRadians - spreadRadians / 2 : facingRadians;
  const request = ctx.projectileRequest;
  for (let index = first; index < first + shots; index += 1) {
    request.x = x;
    request.z = z;
    request.directionRadians = start + gap * index;
    request.speed = delivery.speed;
    request.radius = delivery.radius;
    request.lifeSeconds = delivery.maxDistance / delivery.speed;
    request.damage = damage;
    request.splashRadius = 0;
    request.pierce = 0;
    ctx.spawnHostileProjectile(slot);
  }
}

function dropField(
  ctx: SimContext,
  slot: number,
  field: GroundFieldSpec,
  x: number,
  z: number,
): void {
  const request = ctx.fieldRequest;
  request.x = x;
  request.z = z;
  request.radius = field.radius;
  request.durationSeconds = field.durationSeconds;
  request.tickSeconds = field.tickSeconds;
  request.damage = ctx.enemies.damage[slot]! * field.tickDamageMultiplier;
  request.followHero = false;
  ctx.spawnHostileField(slot);
}

function deliver(
  ctx: SimContext,
  slot: number,
  attack: HostileAttackSpec,
  x: number,
  z: number,
  facingRadians: number,
): void {
  const { delivery } = attack;
  const { enemies } = ctx;
  switch (delivery.kind) {
    case "impact":
      return;
    case "lunge":
      startLunge(ctx, slot, delivery.distance, facingRadians);
      return;
    case "projectiles": {
      const damage = enemies.damage[slot]! * attack.damageMultiplier;
      fireFan(ctx, slot, delivery, damage, x, z, facingRadians);
      return;
    }
    case "field":
      dropField(ctx, slot, delivery, x, z);
      return;
    case "summon":
      summonMinions(ctx, slot, delivery, x, z);
      return;
    case "selfDestruct":
      if (delivery.residue) dropField(ctx, slot, delivery.residue, x, z);
      enemies.xpReward[slot] = 0;
      ctx.destroyEnemy(slot);
      return;
    case "guard":
      enemies.guardSeconds[slot] = delivery.durationSeconds;
      enemies.guardReduction[slot] = delivery.damageReductionPct;
  }
}

export function resolveAttack(
  ctx: SimContext,
  slot: number,
  profile: HostileProfile,
  x: number,
  z: number,
  facingRadians: number,
): void {
  const { enemies } = ctx;
  if (enemies.behaviorState[slot] !== ACTION.windup) return;
  const attack = activeAttack(ctx, profile, slot);
  enemies.marksPending[slot]! -= 1;
  deliver(ctx, slot, attack, x, z, facingRadians);
  finishWindupIfSpent(ctx, slot, attack);
}
