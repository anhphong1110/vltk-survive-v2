import { MAX_ACTIVE_ENEMIES } from "../../contracts/constants.ts";
import type { SimContext, StruckOnce } from "../definitions.ts";
import { carrierMember } from "./carriers.ts";
import type { SkillForm } from "./forms.ts";
import { formHit } from "./hits.ts";
import { isEliteOrBoss } from "./statuses.ts";

const struck: StruckOnce = {
  stamps: new Uint32Array(MAX_ACTIVE_ENEMIES),
  stamp: 0,
};

export function resetContactBlasts(): void {
  struck.stamp += 1;
}

export function contactBlast(
  ctx: SimContext,
  enemy: number,
  form: SkillForm,
  damage: number,
  radius: number,
): void {
  const x = ctx.enemies.buffer.x[enemy]!;
  const z = ctx.enemies.buffer.z[enemy]!;
  const source = formHit(form, damage, radius);
  source.once = struck;
  ctx.strikeCircle(x, z, radius, source);
}

export function guardAgainstElite(
  ctx: SimContext,
  enemy: number,
  form: SkillForm,
): boolean {
  const { eliteShield } = form;
  if (eliteShield === null || !isEliteOrBoss(ctx, enemy)) return false;
  const { maxHp } = ctx.stats;
  ctx.lotusShield = Math.min(ctx.lotusShield, ctx.hero.shield);
  const room = maxHp * eliteShield.capPct - ctx.lotusShield;
  const gained = Math.min(maxHp * eliteShield.maxHpPct, room);
  if (gained <= 0) return true;
  const before = ctx.hero.shield;
  ctx.addShield(gained);
  ctx.lotusShield += ctx.hero.shield - before;
  return true;
}

export function releaseSparks(
  ctx: SimContext,
  slot: number,
  form: SkillForm,
): void {
  const { sparks } = form;
  if (sparks === null) return;
  const { buffer } = ctx.projectiles;
  const x = buffer.x[slot]!;
  const z = buffer.z[slot]!;
  const damage = ctx.projectiles.damage[slot]! * sparks.damagePct;
  const blades = ctx.projectiles.bladeCount[slot]!;
  const fallback = (carrierMember(ctx, slot) * Math.PI * 2) / blades;
  const dx = x - ctx.hero.x;
  const dz = z - ctx.hero.z;
  const request = ctx.projectileRequest;
  request.x = x;
  request.z = z;
  request.directionRadians =
    dx === 0 && dz === 0 ? fallback : Math.atan2(dz, dx);
  request.speed = sparks.speed;
  request.radius = sparks.radius;
  request.lifeSeconds = sparks.maxDistance / sparks.speed;
  request.damage = damage;
  request.splashRadius = 0;
  request.pierce = 0;
  ctx.spawnProjectile(formHit(form, damage, null));
}
