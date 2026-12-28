import { MAX_ACTIVE_ENEMIES } from "../../contracts/constants.ts";
import { ENTITY_FLAGS } from "../../contracts/snapshot.ts";
import { clampX, clampZ } from "../combat/spawns.ts";
import type { HitSource, SimContext } from "../definitions.ts";
import { isAnchored } from "../enemies/lunge.ts";
import type { Writable } from "../state.ts";
import type { SkillForm } from "./forms.ts";

export const BOSS_CROWD_CONTROL_MULTIPLIER = 0.3;

const hit: Writable<HitSource> = {
  skillId: "lienLoi",
  element: "tho",
  tags: [],
  damage: 0,
  aoeRadius: null,
};
const singleTarget = new Uint16Array(1);
export const areaTargets = new Uint16Array(MAX_ACTIVE_ENEMIES);

export function formHit(
  form: SkillForm,
  damage: number,
  aoeRadius: number | null,
): HitSource {
  hit.skillId = form.skillId;
  hit.element = form.element;
  hit.tags = form.tags;
  hit.damage = damage;
  hit.aoeRadius = aoeRadius;
  hit.armorPen = form.armorPen?.ratio ?? 0;
  hit.critBonus = form.critBonus?.bonus ?? 0;
  hit.vsArmor = form.vsArmor;
  hit.once = null;
  return hit;
}

export function isBoss(ctx: SimContext, slot: number): boolean {
  return (ctx.enemies.baseFlags[slot]! & ENTITY_FLAGS.boss) !== 0;
}

export function afflict(ctx: SimContext, slot: number, form: SkillForm): void {
  const { stun, slow } = form;
  const scale = isBoss(ctx, slot) ? BOSS_CROWD_CONTROL_MULTIPLIER : 1;
  if (stun !== null) ctx.stunEnemy(slot, stun.seconds * scale);
  if (slow !== null) {
    ctx.slowEnemy(slot, slow.speedMultiplier, slow.seconds * scale);
  }
}

export function afflictAll(
  ctx: SimContext,
  slots: Uint16Array,
  count: number,
  form: SkillForm,
): void {
  for (let index = 0; index < count; index += 1) {
    afflict(ctx, slots[index]!, form);
  }
}

function executeMultiplier(
  ctx: SimContext,
  slot: number,
  form: SkillForm,
): number {
  const { execute } = form;
  if (execute === null) return 1;
  const { hp, maxHp } = ctx.enemies;
  return hp[slot]! <= maxHp[slot]! * execute.hpRatio
    ? execute.damageMultiplier
    : 1;
}

export function strikeSingle(
  ctx: SimContext,
  slot: number,
  source: HitSource,
): void {
  singleTarget[0] = slot;
  ctx.strikeSequence(singleTarget, 1, source);
}

export function strikeTarget(
  ctx: SimContext,
  slot: number,
  form: SkillForm,
  damage: number,
  aoeRadius: number,
): void {
  const scaled = damage * executeMultiplier(ctx, slot, form);
  strikeSingle(ctx, slot, formHit(form, scaled, aoeRadius));
  afflict(ctx, slot, form);
}

export function pullToward(
  ctx: SimContext,
  slot: number,
  x: number,
  z: number,
  suPerSecond: number,
): void {
  if (isBoss(ctx, slot) || isAnchored(ctx.enemies, slot)) return;
  const { buffer } = ctx.enemies;
  const dx = x - buffer.x[slot]!;
  const dz = z - buffer.z[slot]!;
  const distance = Math.sqrt(dx * dx + dz * dz);
  if (distance === 0) return;
  const share = Math.min(1, (suPerSecond * ctx.dt) / distance);
  buffer.x[slot] = clampX(buffer.x[slot]! + dx * share);
  buffer.z[slot] = clampZ(buffer.z[slot]! + dz * share);
}
