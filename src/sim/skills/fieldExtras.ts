import type { SimContext } from "../definitions.ts";
import { firePatch, igniteGround } from "./burning.ts";
import type { SkillForm } from "./forms.ts";
import { areaTargets, formHit, strikeSingle } from "./hits.ts";
import { anyElementWithin, isEliteOrBoss, markStorm } from "./statuses.ts";

export function lingerSeconds(
  ctx: SimContext,
  form: SkillForm,
  x: number,
  z: number,
  radius: number,
): number {
  const { linger } = form;
  if (linger === null) return 0;
  return anyElementWithin(ctx, x, z, radius, linger.element)
    ? linger.seconds
    : 0;
}

export function markStormed(
  ctx: SimContext,
  form: SkillForm,
  count: number,
  damage: number,
): void {
  const { chainOnDeath } = form;
  if (chainOnDeath === null) return;
  const bolt = damage * chainOnDeath.damagePct;
  for (let index = 0; index < count; index += 1) {
    markStorm(ctx, areaTargets[index]!, bolt, chainOnDeath.range);
  }
}

export function punishElites(
  ctx: SimContext,
  form: SkillForm,
  count: number,
  damage: number,
  radius: number,
): void {
  const { eliteBonus } = form;
  if (eliteBonus === null) return;
  const bonus = damage * eliteBonus.damagePct;
  for (let index = 0; index < count; index += 1) {
    const slot = areaTargets[index]!;
    if (!isEliteOrBoss(ctx, slot)) continue;
    strikeSingle(ctx, slot, formHit(form, bonus, radius));
  }
}

export function dropFireTrail(
  ctx: SimContext,
  slot: number,
  form: SkillForm,
  reach: number,
): void {
  const { fireTrail } = form;
  if (fireTrail === null) return;
  const { x, z } = ctx.projectiles.buffer;
  const damage = ctx.projectiles.damage[slot]! * fireTrail.damagePct;
  const extra = lingerSeconds(ctx, form, ctx.hero.x, ctx.hero.z, reach);
  firePatch.x = x[slot]!;
  firePatch.z = z[slot]!;
  firePatch.radius = fireTrail.radius * ctx.projectiles.radiusScale[slot]!;
  firePatch.seconds = fireTrail.seconds + extra;
  firePatch.tickSeconds = fireTrail.tickSeconds;
  firePatch.damage = damage;
  igniteGround(ctx, form);
}
