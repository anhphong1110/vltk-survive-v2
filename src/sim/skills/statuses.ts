import { ELEMENTS, type ElementId } from "../../contracts/elements.ts";
import { ENTITY_FLAGS } from "../../contracts/snapshot.ts";
import type { SkillEffect } from "../../data/schema.ts";
import type { SimContext } from "../definitions.ts";
import type { SkillForm } from "./forms.ts";
import { BOSS_CROWD_CONTROL_MULTIPLIER, isBoss } from "./hits.ts";

export const SCORCH_TICK_SECONDS = 0.5;
const STORM_GRACE_TICKS = 2;

type EffectOf<Kind extends SkillEffect["kind"]> = Extract<
  SkillEffect,
  { kind: Kind }
>;

const nearby = new Uint16Array(80);

export function hasElement(
  ctx: SimContext,
  slot: number,
  element: ElementId,
): boolean {
  return ELEMENTS[ctx.enemies.buffer.elementIndex[slot]!] === element;
}

export function anyElementWithin(
  ctx: SimContext,
  x: number,
  z: number,
  radius: number,
  element: ElementId,
): boolean {
  const count = ctx.queryCircle(x, z, radius, nearby);
  for (let index = 0; index < count; index += 1) {
    if (hasElement(ctx, nearby[index]!, element)) return true;
  }
  return false;
}

export function isEliteOrBoss(ctx: SimContext, slot: number): boolean {
  const flags = ENTITY_FLAGS.elite | ENTITY_FLAGS.boss;
  return (ctx.enemies.baseFlags[slot]! & flags) !== 0;
}

export function applyShred(
  ctx: SimContext,
  slot: number,
  shred: EffectOf<"shred">,
): void {
  const { armorShred } = ctx.enemies.status;
  armorShred[slot] = Math.min(shred.max, armorShred[slot]! + shred.perHit);
}

export function applyNumb(
  ctx: SimContext,
  slot: number,
  numb: EffectOf<"numb">,
): void {
  if (!hasElement(ctx, slot, numb.element)) return;
  const scale = isBoss(ctx, slot) ? BOSS_CROWD_CONTROL_MULTIPLIER : 1;
  const { status } = ctx.enemies;
  status.numbSeconds[slot] = numb.seconds * scale;
  status.numbRate[slot] = numb.attackSpeedMultiplier;
}

export function applyScorch(
  ctx: SimContext,
  slot: number,
  form: SkillForm,
  hitDamage: number,
): void {
  const { burn } = form;
  if (burn === null || hitDamage <= 0 || !ctx.enemies.isAlive(slot)) return;
  const { scorch, scorchStacks } = ctx.enemies.status;
  const ticks = Math.round(burn.seconds / SCORCH_TICK_SECONDS);
  const share = (hitDamage * burn.damagePct) / ticks;
  const maxStacks = hasElement(ctx, slot, burn.stackElement)
    ? burn.maxStacks
    : 1;
  if (scorch.ticks[slot] === 0) {
    scorch.damage[slot] = 0;
    scorchStacks[slot] = 0;
  }
  scorch.timer[slot] = SCORCH_TICK_SECONDS;
  if (scorchStacks[slot]! < maxStacks) {
    scorchStacks[slot]! += 1;
    scorch.damage[slot]! += share;
  }
  scorch.ticks[slot] = ticks;
  scorch.skill[slot] = ctx.skillIndexOf(form.skillId);
  scorch.element[slot] = ELEMENTS.indexOf(form.element);
}

export function placeSeal(
  ctx: SimContext,
  slot: number,
  seal: EffectOf<"seal">,
  damage: number,
  radius: number,
  castId: number,
): void {
  const { status } = ctx.enemies;
  const sealed = status.sealSeconds[slot]! > 0;
  status.sealSeconds[slot] = sealed
    ? Math.min(status.sealSeconds[slot]!, seal.delaySeconds)
    : seal.delaySeconds;
  status.sealDelay[slot] = seal.delaySeconds;
  status.sealDamage[slot] = (sealed ? status.sealDamage[slot]! : 0) + damage;
  if (!sealed) status.sealAccum[slot] = 0;
  status.sealBasePct[slot] = seal.accumulatePct;
  status.sealCounterPct[slot] = seal.counterPct;
  status.sealCounterElement[slot] = ELEMENTS.indexOf(seal.counterElement);
  status.sealCast[slot] = castId;
  attuneSeal(ctx, slot);
  status.sealRadius[slot] = radius;
  status.sealSpread[slot] = seal.spreadTargets;
  status.sealSpreadPct[slot] = seal.spreadPct;
}

export function attuneSeal(ctx: SimContext, slot: number): void {
  const { status, buffer } = ctx.enemies;
  const countered =
    buffer.elementIndex[slot] === status.sealCounterElement[slot];
  status.sealEcho[slot] = countered
    ? status.sealCounterPct[slot]!
    : status.sealBasePct[slot]!;
}

export function markStorm(
  ctx: SimContext,
  slot: number,
  damage: number,
  range: number,
): void {
  const { status } = ctx.enemies;
  status.stormSeconds[slot] = STORM_GRACE_TICKS * ctx.dt;
  status.stormDamage[slot] = damage;
  status.stormRange[slot] = range;
}
