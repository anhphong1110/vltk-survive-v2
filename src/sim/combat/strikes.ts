import type { ElementId } from "../../contracts/elements.ts";
import { ELEMENTS } from "../../contracts/elements.ts";
import type { TagBonus } from "../../contracts/gear.ts";
import type { SkillTag } from "../../contracts/skills.ts";
import { ENTITY_FLAGS } from "../../contracts/snapshot.ts";
import { elementMultipliers } from "../../rules/elements.ts";
import {
  armorMitigation,
  resolveDamage,
  tagBonusMultiplier,
  type DamageOutcome,
} from "../../rules/damage.ts";
import {
  resolveFalloff,
  targetingShape,
  type TargetingShape,
} from "../../rules/falloff.ts";
import { ringDamageMultiplier } from "../../rules/gearRing.ts";
import {
  LINK_DAMAGE_SHARE,
  linkedPartnerSlot,
  recordDamageTaken,
} from "../affixes.ts";
import type { HitSource, StruckOnce } from "../definitions.ts";
import { noteSubWaveKill } from "../spawner.ts";
import type { DamageScratch, SimRuntime } from "../state.ts";
import { isInsideCone } from "./shapes.ts";

const HIT_FLASH_SECONDS = 0.1;
const RADIUS_ONLY_TAGS: readonly SkillTag[] = [];
const PREAPPLIED_TAG_BONUSES: readonly TagBonus[] = [];

export function createDamageScratch(): DamageScratch {
  return {
    packet: {
      amount: 0,
      element: "kim",
      armorPen: 0,
      critChance: 0,
      critMultiplier: 1,
      aoeRadius: null,
      tags: [],
    },
    modifiers: { skillScale: 1, tagBonuses: [], elementMultiplier: 1 },
    target: { armor: 0, affixMask: 0, falloffMultiplier: 1 },
    outcome: { amount: 0, critical: false },
  };
}

function armorBreakMultiplier(source: HitSource, armor: number): number {
  const { vsArmor } = source;
  if (!vsArmor || armor < vsArmor.minArmor) return 1;
  return vsArmor.damageMultiplier;
}

function rollDamage(
  rt: SimRuntime,
  slot: number,
  source: HitSource,
  falloff: number,
  shapeTags: readonly SkillTag[],
): DamageOutcome {
  const { packet, modifiers, target, outcome } = rt.damageScratch;
  const { enemies, stats } = rt;
  const enemyElement: ElementId =
    ELEMENTS[enemies.buffer.elementIndex[slot]!]!;
  packet.amount = source.damage;
  packet.element = source.element;
  const adjustment = rt.legendary.beforeHit(slot);
  packet.armorPen =
    stats.armorPen + adjustment.armorPenBonus + (source.armorPen ?? 0);
  packet.critChance = source.literal ? 0 : stats.critChance;
  packet.critMultiplier = stats.critMultiplier + (source.critBonus ?? 0);
  packet.aoeRadius = source.aoeRadius;
  packet.tags = shapeTags;
  modifiers.skillScale = source.literal
    ? 1
    : (stats.damageMultiplier + rt.legendary.damagePctBonus) *
      rt.buffModifiers.damageMultiplier *
      adjustment.damageMultiplier *
      armorBreakMultiplier(source, enemies.armor[slot]!) *
      ringDamageMultiplier(rt.modifiers.ringBonus) *
      tagBonusMultiplier(source.tags, rt.modifiers.tagBonuses);
  modifiers.tagBonuses = PREAPPLIED_TAG_BONUSES;
  modifiers.elementMultiplier = elementMultipliers(
    source.element,
    enemyElement,
    rt.modifiers.ringBonus,
  ).damageDealt;
  target.armor = enemies.armor[slot]! * (1 - enemies.status.armorShred[slot]!);
  target.affixMask = enemies.buffer.affixMask[slot]!;
  target.falloffMultiplier = falloff;
  return resolveDamage(outcome, packet, modifiers, target, rt.rng);
}

export function hitEnemy(
  rt: SimRuntime,
  slot: number,
  source: HitSource,
  falloff: number,
  shapeTags: readonly SkillTag[] = source.tags,
): void {
  const { enemies } = rt;
  if (enemies.hp[slot]! <= 0) return;
  const outcome = rollDamage(rt, slot, source, falloff, shapeTags);
  const reduction =
    enemies.guardSeconds[slot]! > 0 ? enemies.guardReduction[slot]! : 0;
  const amount = outcome.amount * (1 - reduction);
  const partner = linkedPartnerSlot(enemies, slot);
  const shared =
    partner < 0
      ? 0
      : Math.min(enemies.hp[slot]!, amount) * LINK_DAMAGE_SHARE;
  const dealt = loseHp(rt, slot, amount - shared, outcome.critical, source);
  if (partner >= 0) loseHp(rt, partner, shared, false, source);
  rt.legendary.afterHit(
    slot,
    source,
    amount - shared,
    falloff,
    outcome.critical,
  );
  enemies.status.struckDamage[slot] = dealt;
}

export function dealDirect(
  rt: SimRuntime,
  slot: number,
  amount: number,
  source: HitSource,
): void {
  if (rt.enemies.hp[slot]! <= 0) return;
  loseHp(rt, slot, amount, false, source);
}

function loseHp(
  rt: SimRuntime,
  slot: number,
  amount: number,
  critical: boolean,
  source: HitSource,
): number {
  const { enemies } = rt;
  const hp = enemies.hp[slot]!;
  let dealt = Math.min(hp, amount);
  if (enemies.transitionCapSeconds[slot]! > 0) {
    dealt = Math.min(dealt, enemies.transitionCapRemaining[slot]!);
    enemies.transitionCapRemaining[slot]! -= dealt;
  }
  enemies.hp[slot] = hp - dealt;
  recordDamageTaken(enemies, slot, dealt, rt.snapshot.tick);
  if (enemies.countsTowardWave[slot] === 1) rt.remainingHp -= dealt;
  enemies.hitSeconds[slot] = HIT_FLASH_SECONDS;
  enemies.buffer.hpRatio[slot] =
    enemies.hp[slot]! / enemies.maxHp[slot]!;
  if (enemies.status.sealSeconds[slot]! > 0) {
    enemies.status.sealAccum[slot]! += dealt;
  }
  const fireSteal =
    source.element === "hoa" ? rt.buffModifiers.fireLifeSteal : 0;
  const heal =
    dealt *
    (rt.stats.lifeSteal + rt.legendary.lifeStealBonus + fireSteal);
  rt.pendingHeal += heal;
  rt.legendary.onLifeSteal(heal);
  const event = rt.events.emit("enemyDamaged");
  event.enemyUid = enemies.buffer.uid[slot]!;
  event.amount = dealt;
  event.critical = critical;
  event.element = source.element;
  event.skillId = source.skillId;
  event.x = enemies.buffer.x[slot]!;
  event.z = enemies.buffer.z[slot]!;
  if (enemies.hp[slot]! <= 0) {
    announceKill(rt, slot);
    rt.legendary.onKill(slot, amount, source);
  }
  return dealt;
}

export function destroyEnemy(rt: SimRuntime, slot: number): void {
  const { enemies } = rt;
  const hp = enemies.hp[slot]!;
  if (hp <= 0) return;
  if (enemies.countsTowardWave[slot] === 1) rt.remainingHp -= hp;
  enemies.hp[slot] = 0;
  enemies.buffer.hpRatio[slot] = 0;
  announceKill(rt, slot);
}

function announceKill(rt: SimRuntime, slot: number): void {
  const { enemies } = rt;
  noteSubWaveKill(rt.spawnPlan, enemies.subWaveTag[slot]!);
  const event = rt.events.emit("enemyKilled");
  event.enemyUid = enemies.buffer.uid[slot]!;
  event.kindId = rt.hostileKinds[enemies.buffer.kindIndex[slot]!]!;
  event.elite = (enemies.baseFlags[slot]! & ENTITY_FLAGS.elite) !== 0;
  event.x = enemies.buffer.x[slot]!;
  event.z = enemies.buffer.z[slot]!;
}

function slotForId(
  rt: SimRuntime,
  slots: Uint16Array,
  count: number,
  uid: number,
): number {
  for (let index = 0; index < count; index += 1) {
    const slot = slots[index]!;
    if (rt.enemies.buffer.uid[slot] === uid) return slot;
  }
  return -1;
}

function strikeOrdered(
  rt: SimRuntime,
  slots: Uint16Array,
  count: number,
  source: HitSource,
  shape: TargetingShape,
  originX: number,
  originZ: number,
): number {
  const { candidateIds, candidateDistances, enemies } = rt;
  for (let index = 0; index < count; index += 1) {
    const slot = slots[index]!;
    const dx = enemies.buffer.x[slot]! - originX;
    const dz = enemies.buffer.z[slot]! - originZ;
    candidateIds[index] = enemies.buffer.uid[slot]!;
    candidateDistances[index] = dx * dx + dz * dz;
  }
  const result = resolveFalloff(
    rt.falloff,
    shape,
    candidateIds,
    candidateDistances,
    count,
  );
  const shapeTags = shape === "sequence" ? source.tags : RADIUS_ONLY_TAGS;
  for (let index = 0; index < result.count; index += 1) {
    const slot = slotForId(rt, slots, count, result.targetIds[index]!);
    hitEnemy(rt, slot, source, result.multipliers[index]!, shapeTags);
  }
  return result.count;
}

export function strikeCircle(
  rt: SimRuntime,
  x: number,
  z: number,
  radius: number,
  source: HitSource,
): number {
  let count = rt.queryCircle(x, z, radius, rt.strikeSlots);
  if (source.once) count = keepUnstruck(rt.strikeSlots, count, source.once);
  const shape = targetingShape(source.aoeRadius, RADIUS_ONLY_TAGS);
  return strikeOrdered(rt, rt.strikeSlots, count, source, shape, x, z);
}

function keepUnstruck(
  slots: Uint16Array,
  count: number,
  { stamps, stamp }: StruckOnce,
): number {
  let kept = 0;
  for (let index = 0; index < count; index += 1) {
    const slot = slots[index]!;
    if (stamps[slot] === stamp) continue;
    stamps[slot] = stamp;
    slots[kept] = slot;
    kept += 1;
  }
  return kept;
}

export function strikeCone(
  rt: SimRuntime,
  x: number,
  z: number,
  radius: number,
  facingRadians: number,
  halfAngleRadians: number,
  source: HitSource,
): number {
  const { buffer } = rt.enemies;
  const found = rt.queryCircle(x, z, radius, rt.strikeSlots);
  let count = 0;
  for (let index = 0; index < found; index += 1) {
    const slot = rt.strikeSlots[index]!;
    const inside = isInsideCone(
      buffer.x[slot]! - x,
      buffer.z[slot]! - z,
      facingRadians,
      halfAngleRadians,
    );
    if (!inside) continue;
    rt.strikeSlots[count] = slot;
    count += 1;
  }
  const shape = targetingShape(source.aoeRadius, RADIUS_ONLY_TAGS);
  return strikeOrdered(rt, rt.strikeSlots, count, source, shape, x, z);
}

export function strikeSequence(
  rt: SimRuntime,
  slots: Uint16Array,
  count: number,
  source: HitSource,
): number {
  let living = 0;
  for (let index = 0; index < count; index += 1) {
    const slot = slots[index]!;
    if (!rt.enemies.isAlive(slot)) continue;
    rt.strikeSlots[living] = slot;
    living += 1;
  }
  return strikeOrdered(rt, rt.strikeSlots, living, source, "sequence", 0, 0);
}

export function mitigatedHeroDamage(
  rt: SimRuntime,
  amount: number,
  element: ElementId,
): number {
  const taken = elementMultipliers(
    rt.heroElement,
    element,
    rt.modifiers.ringBonus,
  ).damageTaken;
  const resisted =
    rt.buffModifiers.elementResist[ELEMENTS.indexOf(element)]!;
  return (
    amount *
    taken *
    armorMitigation(rt.stats.armor + rt.buffModifiers.armorBonus, 0) *
    (1 - resisted) *
    rt.buffModifiers.damageTakenMultiplier *
    rt.legendary.damageTakenMultiplier
  );
}
