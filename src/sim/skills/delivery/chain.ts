import { falloffMultiplier } from "../../../rules/falloff.ts";
import type { SimContext, SkillCast } from "../../definitions.ts";
import type { DeliveryOf, SkillForm } from "../forms.ts";
import { formHit, strikeSingle } from "../hits.ts";
import { hitsOn, markHit, pickTarget, targetSearch } from "../targeting.ts";
import type { DeliveryExecutor } from "./executor.ts";

type ChainForm = SkillForm<DeliveryOf<"chain">>;

function firstLink(
  ctx: SimContext,
  cast: SkillCast,
  form: ChainForm,
): number {
  targetSearch.orderX = cast.targetX;
  targetSearch.orderZ = cast.targetZ;
  targetSearch.gateX = ctx.hero.x;
  targetSearch.gateZ = ctx.hero.z;
  targetSearch.range = form.range * cast.rangeScale;
  targetSearch.maxHits = form.delivery.maxHitsPerTarget;
  targetSearch.excluded = -1;
  return pickTarget(ctx);
}

function nextLink(
  ctx: SimContext,
  from: number,
  form: ChainForm,
  jumpScale: number,
): number {
  const { x, z } = ctx.enemies.buffer;
  const { maxHitsPerTarget } = form.delivery;
  const jumpRange = form.delivery.jumpRange * jumpScale;
  targetSearch.orderX = x[from]!;
  targetSearch.orderZ = z[from]!;
  targetSearch.gateX = x[from]!;
  targetSearch.gateZ = z[from]!;
  targetSearch.range = jumpRange;
  targetSearch.maxHits = maxHitsPerTarget;
  targetSearch.excluded = from;
  const next = pickTarget(ctx);
  if (next >= 0) return next;
  const canRepeat =
    ctx.enemies.isAlive(from) && hitsOn(ctx, from) < maxHitsPerTarget;
  return canRepeat ? from : -1;
}

export function castChain(
  ctx: SimContext,
  cast: SkillCast,
  form: ChainForm,
): void {
  const damage = cast.damage * form.damageMultiplier;
  const targets = form.delivery.targets + cast.params.chainTargets;
  ctx.beginVisit();
  let current = firstLink(ctx, cast, form);
  for (let rank = 1; current >= 0 && rank <= targets; rank += 1) {
    const scaled = damage * falloffMultiplier(rank);
    strikeSingle(ctx, current, formHit(form, scaled, null));
    markHit(ctx, current);
    current = nextLink(ctx, current, form, cast.radiusScale);
  }
}

export const chainDelivery: DeliveryExecutor<"chain"> = {
  activate: castChain,
};
