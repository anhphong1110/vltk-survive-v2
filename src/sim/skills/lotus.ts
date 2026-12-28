import { MAX_ACTIVE_ENEMIES } from "../../contracts/constants.ts";
import type { SimContext } from "../definitions.ts";
import { carrierMember } from "./carriers.ts";
import type { SkillForm } from "./forms.ts";
import { formHit } from "./hits.ts";
import { isEliteOrBoss } from "./statuses.ts";

const blastX = new Float32Array(MAX_ACTIVE_ENEMIES);
const blastZ = new Float32Array(MAX_ACTIVE_ENEMIES);
let blasts = 0;

export function resetContactBlasts(): void {
  blasts = 0;
}

function isBlasted(x: number, z: number, radius: number): boolean {
  for (let index = 0; index < blasts; index += 1) {
    const dx = x - blastX[index]!;
    const dz = z - blastZ[index]!;
    if (dx * dx + dz * dz <= radius * radius) return true;
  }
  return false;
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
  if (isBlasted(x, z, radius)) return;
  blastX[blasts] = x;
  blastZ[blasts] = z;
  blasts += 1;
  ctx.strikeCircle(x, z, radius, formHit(form, damage, radius));
}

export function guardAgainstElite(
  ctx: SimContext,
  enemy: number,
  form: SkillForm,
): boolean {
  const { eliteShield } = form;
  if (eliteShield === null || !isEliteOrBoss(ctx, enemy)) return false;
  const { maxHp } = ctx.stats;
  const room = maxHp * eliteShield.capPct - ctx.hero.shield;
  const gained = Math.min(maxHp * eliteShield.maxHpPct, room);
  if (gained > 0) ctx.addShield(gained);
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
