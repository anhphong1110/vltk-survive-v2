import { affixBit, type AffixId } from "../../src/contracts/index.ts";
import { ELITE_AFFIX_SPECS } from "../../src/data/index.ts";
import { grantAffixes } from "../../src/sim/affixes.ts";
import { hitEnemy } from "../../src/sim/combat/strikes.ts";
import type { HitSource } from "../../src/sim/definitions.ts";
import { createArena, type Arena } from "./zone12.harness.ts";

export const KIND = "enemy:cuocPhi";
export const ALL_AFFIXES = ELITE_AFFIX_SPECS.map((spec) => spec.id);

export const arenaFor = () => createArena({ wave: 16, morphology: "elite" });

export function maskOf(...affixes: readonly AffixId[]): number {
  return affixes.reduce((mask, id) => mask | affixBit(id), 0);
}

export function idsIn(mask: number): AffixId[] {
  return ALL_AFFIXES.filter((id) => (mask & affixBit(id)) !== 0);
}

export function freezeAttacks(arena: Arena, uid: number): void {
  const { enemies } = arena.rt;
  const slot = arena.slotOf(uid);
  enemies.contactCooldown[slot] = Infinity;
  const stride = enemies.cooldownsByAttack.length / enemies.buffer.capacity;
  enemies.cooldownsByAttack.fill(Infinity, slot * stride, (slot + 1) * stride);
}

export function freeze(arena: Arena, uid: number): void {
  freezeAttacks(arena, uid);
  arena.rt.enemies.speed[arena.slotOf(uid)] = 0;
}

export function elite(
  arena: Arena,
  x: number,
  z: number,
  ...affixes: readonly AffixId[]
): number {
  const uid = arena.spawn(KIND, x, z);
  grantAffixes(arena.rt, arena.slotOf(uid), maskOf(...affixes));
  freeze(arena, uid);
  return uid;
}

export function strike(
  arena: Arena,
  uid: number,
  damage: number,
  aoeRadius: number | null = 70,
): number {
  const source: HitSource = {
    skillId: "lienLoi",
    element: "kim",
    tags: [],
    damage,
    aoeRadius,
  };
  const slot = arena.slotOf(uid);
  const before = arena.rt.enemies.hp[slot]!;
  hitEnemy(arena.rt, slot, source, 1);
  return before - arena.rt.enemies.hp[slot]!;
}

export const hpOf = (arena: Arena, uid: number) =>
  arena.rt.enemies.hp[arena.slotOf(uid)]!;

export const linkOf = (arena: Arena, uid: number) =>
  arena.rt.enemies.linkPartnerUid[arena.slotOf(uid)];

export function phanChanTarget(arena: Arena, uid: number) {
  const slot = arena.slotOf(uid);
  const { enemies } = arena.rt;
  const unit = strike(arena, uid, 1000) / 1000;
  enemies.damageWindow.fill(0);
  enemies.maxHp[slot] = 1e6;
  enemies.hp[slot] = 1e6;
  return (share: number) => strike(arena, uid, (share * 1e6) / unit);
}
