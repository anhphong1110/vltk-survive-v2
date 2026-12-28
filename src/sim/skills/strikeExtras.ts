import type { SimContext, SkillCast } from "../definitions.ts";
import type { SkillForm } from "./forms.ts";
import { afflictAll, areaTargets, formHit } from "./hits.ts";
import { applyNumb, applyShred, placeSeal } from "./statuses.ts";

export function mendOnHit(
  ctx: SimContext,
  cast: SkillCast,
  form: SkillForm,
  hits: number,
  healedIndex: number,
): void {
  const { healOnHit } = form;
  if (healOnHit === null || hits <= 0) return;
  const healed = cast.memory[healedIndex]!;
  const gained = Math.min(
    healOnHit.maxHpPct * hits,
    healOnHit.capPct - healed,
  );
  if (gained <= 0) return;
  cast.memory[healedIndex] = healed + gained;
  ctx.healHero(ctx.stats.maxHp * gained);
}

export function markWounds(
  ctx: SimContext,
  slot: number,
  form: SkillForm,
): void {
  if (form.shred !== null) applyShred(ctx, slot, form.shred);
  if (form.numb !== null) applyNumb(ctx, slot, form.numb);
}

export function burstNova(
  ctx: SimContext,
  cast: SkillCast,
  form: SkillForm,
  x: number,
  z: number,
  damage: number,
): number {
  if (form.nova === null) return 0;
  const radius = form.nova.radius * cast.radiusScale;
  const count = ctx.queryCircle(x, z, radius, areaTargets);
  ctx.strikeSequence(areaTargets, count, formHit(form, damage, radius));
  afflictAll(ctx, areaTargets, count, form);
  return count;
}

export function sealImpact(
  ctx: SimContext,
  cast: SkillCast,
  form: SkillForm,
  slot: number,
  damage: number,
  radius: number,
): void {
  if (form.seal === null || slot < 0) return;
  placeSeal(ctx, slot, form.seal, damage, radius);
}
