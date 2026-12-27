import { AOE_NARROW_RADIUS } from "../../../contracts/combat.ts";
import { falloffMultiplier } from "../../../rules/falloff.ts";
import type { SimContext, SkillCast } from "../../definitions.ts";
import { fireDueBursts, FIRST_FREE_MEMORY, startBursts } from "../bursts.ts";
import { firePatch, flatTickDamage, igniteGround } from "../burning.ts";
import {
  createDistanceOrder,
  insertByDistanceThenUid,
} from "../distanceOrder.ts";
import type { DeliveryOf, SkillForm } from "../forms.ts";
import { areaTargets, formHit, strikeTarget } from "../hits.ts";
import { markHit, pickTarget, targetSearch } from "../targeting.ts";
import type { DeliveryExecutor } from "./executor.ts";

type StrikeForm = SkillForm<DeliveryOf<"strike">>;

const IMPACT_X = FIRST_FREE_MEMORY;
const IMPACT_Z = FIRST_FREE_MEMORY + 1;
const STRUCK_UIDS = FIRST_FREE_MEMORY + 2;
export const MAX_DISTINCT_STRIKES = 4;
const HEALS = STRUCK_UIDS + MAX_DISTINCT_STRIKES;
const impactOrder = createDistanceOrder();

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

function burstOnKill(
  ctx: SimContext,
  cast: SkillCast,
  form: StrikeForm,
  slot: number,
  damage: number,
): void {
  const { explosion } = form;
  if (explosion === null) return;
  const { x, z } = ctx.enemies.buffer;
  const radius = explosion.radius * cast.radiusScale;
  const burst = damage * explosion.damagePct;
  ctx.strikeCircle(x[slot]!, z[slot]!, radius, formHit(form, burst, radius));
}

function mendOnKill(
  ctx: SimContext,
  cast: SkillCast,
  form: StrikeForm,
): void {
  const { healOnKill } = form;
  if (healOnKill === null) return;
  if (cast.memory[HEALS]! >= healOnKill.maxKillsPerCast) return;
  cast.memory[HEALS] = cast.memory[HEALS]! + 1;
  ctx.healHero(ctx.stats.maxHp * healOnKill.maxHpPct);
}

function smiteTarget(
  ctx: SimContext,
  cast: SkillCast,
  form: StrikeForm,
  slot: number,
  damage: number,
  radius: number,
  rank: number,
): void {
  const wasAlive = ctx.enemies.isAlive(slot);
  const share = radius < AOE_NARROW_RADIUS ? 1 : falloffMultiplier(rank);
  strikeTarget(ctx, slot, form, damage * share, radius);
  if (!wasAlive || ctx.enemies.isAlive(slot)) return;
  mendOnKill(ctx, cast, form);
  burstOnKill(ctx, cast, form, slot, damage);
}

function orderFromImpact(
  ctx: SimContext,
  cast: SkillCast,
  radius: number,
): number {
  const impactX = cast.memory[IMPACT_X]!;
  const impactZ = cast.memory[IMPACT_Z]!;
  const count = ctx.queryCircle(impactX, impactZ, radius, areaTargets);
  if (radius < AOE_NARROW_RADIUS) return count;
  const { x, z, uid } = ctx.enemies.buffer;
  for (let index = 0; index < count; index += 1) {
    const slot = areaTargets[index]!;
    const dx = x[slot]! - impactX;
    const dz = z[slot]! - impactZ;
    const distance = dx * dx + dz * dz;
    insertByDistanceThenUid(impactOrder, index, uid, slot, distance);
  }
  areaTargets.set(impactOrder.slots);
  return count;
}

function scorch(ctx: SimContext, cast: SkillCast, form: StrikeForm): void {
  const { groundFire } = form;
  if (groundFire === null) return;
  firePatch.x = cast.memory[IMPACT_X]!;
  firePatch.z = cast.memory[IMPACT_Z]!;
  firePatch.radius = groundFire.radius * cast.radiusScale;
  firePatch.seconds = groundFire.seconds * (1 + cast.params.durationPct);
  firePatch.tickSeconds = groundFire.tickSeconds;
  firePatch.damage = flatTickDamage(form, cast, groundFire.tickDamage);
  igniteGround(ctx, form);
}

function announceStrike(ctx: SimContext, cast: SkillCast): void {
  const event = ctx.events.emit("skillStrikeLanded");
  event.skillId = cast.skillId;
  event.x = cast.memory[IMPACT_X]!;
  event.z = cast.memory[IMPACT_Z]!;
  event.radiusScale = cast.radiusScale;
}

function smite(
  ctx: SimContext,
  cast: SkillCast,
  form: StrikeForm,
  index: number,
): void {
  if (!aimImpact(ctx, cast, form, index)) return;
  if (index === 0) {
    cast.impactX = cast.memory[IMPACT_X]!;
    cast.impactZ = cast.memory[IMPACT_Z]!;
  } else announceStrike(ctx, cast);
  const radius = form.delivery.radius * cast.radiusScale;
  const count = orderFromImpact(ctx, cast, radius);
  const damage = cast.damage * form.damageMultiplier;
  ctx.noteImpact(
    cast.memory[IMPACT_X]!,
    cast.memory[IMPACT_Z]!,
    formHit(form, damage, radius),
  );
  for (let target = 0; target < count; target += 1) {
    const slot = areaTargets[target]!;
    smiteTarget(ctx, cast, form, slot, damage, radius, target + 1);
  }
  scorch(ctx, cast, form);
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
    cast.memory[HEALS] = 0;
    fireStrikes(ctx, cast, form);
  },
  activeTick: fireStrikes,
};
