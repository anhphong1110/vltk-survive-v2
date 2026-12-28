import { ELEMENTS } from "../../contracts/elements.ts";
import type { BuffWardSpec } from "../../data/schema.ts";
import { clampX, clampZ } from "../combat/spawns.ts";
import type {
  BuffModifiers,
  HitSource,
  SimContext,
  SkillCast,
} from "../definitions.ts";
import { isAnchored } from "../enemies/lunge.ts";
import type { Writable } from "../state.ts";
import { areaTargets, isBoss } from "./hits.ts";

const REFLECTED_DAMAGE = 4;
const KNOCKED = 5;

const reflectHit: Writable<HitSource> = {
  skillId: "banThachLoiGiap",
  element: "tho",
  tags: [],
  damage: 0,
  aoeRadius: null,
};

export function createBuffModifiers(): BuffModifiers {
  return {
    damageMultiplier: 1,
    attackSpeedMultiplier: 1,
    moveSpeedMultiplier: 1,
    damageTakenMultiplier: 1,
    armorBonus: 0,
    fireLifeSteal: 0,
    elementResist: new Float64Array(ELEMENTS.length),
  };
}

export function resetBuffModifiers(modifiers: BuffModifiers): void {
  modifiers.damageMultiplier = 1;
  modifiers.attackSpeedMultiplier = 1;
  modifiers.moveSpeedMultiplier = 1;
  modifiers.damageTakenMultiplier = 1;
  modifiers.armorBonus = 0;
  modifiers.fireLifeSteal = 0;
  modifiers.elementResist.fill(0);
}

export function applyWard(
  modifiers: BuffModifiers,
  ward: BuffWardSpec,
  level: number,
): void {
  const gained = level - 1;
  modifiers.armorBonus += ward.armor + ward.armorPerLevel * gained;
  modifiers.elementResist[ELEMENTS.indexOf(ward.resist.element)] =
    ward.resist.reduction;
  const { lifeSteal } = ward;
  if (lifeSteal === null) return;
  modifiers.fireLifeSteal += lifeSteal.pct + lifeSteal.pctPerLevel * gained;
}

export function startWard(cast: SkillCast): void {
  cast.memory[REFLECTED_DAMAGE] = 0;
  cast.memory[KNOCKED] = 0;
}

export function absorbWardHit(
  ward: BuffWardSpec,
  cast: SkillCast,
  amount: number,
): void {
  if (ward.reflect === null) return;
  cast.memory[REFLECTED_DAMAGE] =
    cast.memory[REFLECTED_DAMAGE]! + amount * ward.reflect.damagePct;
}

function reflectNova(
  ctx: SimContext,
  cast: SkillCast,
  baseRadius: number,
): void {
  const damage = cast.memory[REFLECTED_DAMAGE]!;
  if (damage <= 0) return;
  cast.memory[REFLECTED_DAMAGE] = 0;
  reflectHit.skillId = cast.skillId;
  reflectHit.element = cast.element;
  reflectHit.tags = cast.tags;
  reflectHit.damage = damage;
  reflectHit.literal = true;
  reflectHit.aoeRadius = baseRadius * cast.radiusScale;
  const { x, z } = ctx.hero;
  ctx.strikeCircle(x, z, reflectHit.aoeRadius, reflectHit);
  const event = ctx.events.emit("skillStrikeLanded");
  event.skillId = cast.skillId;
  event.x = x;
  event.z = z;
  event.radiusScale = cast.radiusScale;
}

function knockBack(
  ctx: SimContext,
  radius: number,
  distanceSu: number,
): void {
  const { x: heroX, z: heroZ } = ctx.hero;
  const count = ctx.queryCircle(heroX, heroZ, radius, areaTargets);
  const { x, z } = ctx.enemies.buffer;
  for (let index = 0; index < count; index += 1) {
    const slot = areaTargets[index]!;
    if (isBoss(ctx, slot) || isAnchored(ctx.enemies, slot)) continue;
    const dx = x[slot]! - heroX;
    const dz = z[slot]! - heroZ;
    const length = Math.sqrt(dx * dx + dz * dz);
    if (length === 0) continue;
    x[slot] = clampX(x[slot]! + (dx / length) * distanceSu);
    z[slot] = clampZ(z[slot]! + (dz / length) * distanceSu);
  }
}

export function tickWard(
  ctx: SimContext,
  cast: SkillCast,
  ward: BuffWardSpec,
): void {
  if (ward.reflect !== null) reflectNova(ctx, cast, ward.reflect.radius);
  const { knockback } = ward;
  if (knockback === null || cast.memory[KNOCKED] === 1) return;
  if (ctx.hero.hp >= ctx.hero.maxHp * knockback.hpRatio) return;
  cast.memory[KNOCKED] = 1;
  knockBack(ctx, knockback.radius * cast.radiusScale, knockback.distance);
}
