import type { SimContext, SkillCast } from "../../definitions.ts";
import { fireDueBursts, FIRST_FREE_MEMORY, startBursts } from "../bursts.ts";
import type { DeliveryOf, SkillForm } from "../forms.ts";
import { areaTargets, formHit, strikeTarget } from "../hits.ts";
import { markHit, pickTarget, targetSearch } from "../targeting.ts";
import type { DeliveryExecutor } from "./executor.ts";

type StrikeForm = SkillForm<DeliveryOf<"strike">>;

const IMPACT_X = FIRST_FREE_MEMORY;
const IMPACT_Z = FIRST_FREE_MEMORY + 1;
const STRUCK_UIDS = FIRST_FREE_MEMORY + 2;
export const MAX_DISTINCT_STRIKES = 4;

function markStruck(ctx: SimContext, cast: SkillCast, struck: number): void {
  ctx.beginVisit();
  for (let index = 0; index < struck; index += 1) {
    const slot = ctx.enemies.slotOfUid(cast.memory[STRUCK_UIDS + index]!);
    if (slot >= 0) markHit(ctx, slot);
  }
}

function pickFresh(
  ctx: SimContext,
  cast: SkillCast,
  form: StrikeForm,
  struck: number,
): number {
  markStruck(ctx, cast, struck);
  targetSearch.orderX = cast.targetX;
  targetSearch.orderZ = cast.targetZ;
  targetSearch.gateX = ctx.hero.x;
  targetSearch.gateZ = ctx.hero.z;
  targetSearch.range = form.range * cast.rangeScale;
  targetSearch.maxHits = 1;
  targetSearch.excluded = -1;
  return pickTarget(ctx);
}

function aimImpact(
  ctx: SimContext,
  cast: SkillCast,
  form: StrikeForm,
  index: number,
): boolean {
  if (index >= form.delivery.distinctTargets) return true;
  const slot = pickFresh(ctx, cast, form, index);
  if (slot < 0) {
    cast.memory[STRUCK_UIDS + index] = 0;
    cast.memory[IMPACT_X] = cast.targetX;
    cast.memory[IMPACT_Z] = cast.targetZ;
    return index === 0;
  }
  const { x, z, uid } = ctx.enemies.buffer;
  cast.memory[STRUCK_UIDS + index] = uid[slot]!;
  cast.memory[IMPACT_X] = x[slot]!;
  cast.memory[IMPACT_Z] = z[slot]!;
  return true;
}

function smite(
  ctx: SimContext,
  cast: SkillCast,
  form: StrikeForm,
  index: number,
): void {
  if (!aimImpact(ctx, cast, form, index)) return;
  const radius = form.delivery.radius * cast.radiusScale;
  const count = ctx.queryCircle(
    cast.memory[IMPACT_X]!,
    cast.memory[IMPACT_Z]!,
    radius,
    areaTargets,
  );
  const damage = cast.damage * form.damageMultiplier;
  ctx.noteImpact(
    cast.memory[IMPACT_X]!,
    cast.memory[IMPACT_Z]!,
    formHit(form, damage, radius),
  );
  for (let target = 0; target < count; target += 1) {
    strikeTarget(ctx, areaTargets[target]!, form, damage, radius);
  }
}

function fireStrikes(
  ctx: SimContext,
  cast: SkillCast,
  form: StrikeForm,
): void {
  const { strikes, strikeIntervalSeconds } = form.delivery;
  fireDueBursts(ctx, cast, form, strikes, strikeIntervalSeconds, smite);
}

export const strikeDelivery: DeliveryExecutor<"strike"> = {
  activate(ctx, cast, form) {
    startBursts(cast);
    fireStrikes(ctx, cast, form);
  },
  activeTick: fireStrikes,
};
