import { TELEGRAPH_KINDS } from "../../contracts/combat.ts";
import { DAMAGE_SOURCES, type DamageSource } from "../../contracts/run.ts";
import { resolveAffixTelegraph } from "../affixes.ts";
import { damageHeroFrom } from "../combat/heroDamage.ts";
import { isInsideCone, isInsideLine } from "../combat/shapes.ts";
import { strikeCircle } from "../combat/strikes.ts";
import type { SimRuntime } from "../state.ts";
import { HERO_RADIUS_SU } from "./heroSystem.ts";

function pulseField(rt: SimRuntime, slot: number): void {
  const { fields } = rt;
  const { x, z, radius, hostile, elementIndex } = fields.buffer;
  if (hostile[slot] === 0) {
    if (fields.damage[slot]! <= 0) return;
    const source = rt.storedSource(
      fields.skillIndex[slot]!,
      fields.damage[slot]!,
      elementIndex[slot]!,
      fields.tags[slot]!,
    );
    source.aoeRadius = radius[slot]!;
    rt.activeCast = fields.castId[slot]!;
    strikeCircle(rt, x[slot]!, z[slot]!, radius[slot]!, source);
    rt.activeCast = 0;
    return;
  }
  const dx = rt.snapshot.hero.x - x[slot]!;
  const dz = rt.snapshot.hero.z - z[slot]!;
  const reach = radius[slot]! + HERO_RADIUS_SU;
  if (dx * dx + dz * dz > reach * reach) return;
  damageHeroFrom(
    rt,
    fields.damage[slot]!,
    elementIndex[slot]!,
    fields.sourceUid[slot]!,
    fields.sourceKind[slot]!,
    DAMAGE_SOURCES[fields.sourceClass[slot]!]!,
  );
}

export function updateFields(rt: SimRuntime): void {
  const { fields, dt } = rt;
  const { x, z, remainingRatio } = fields.buffer;
  for (let slot = fields.count - 1; slot >= 0; slot -= 1) {
    fields.lifeSeconds[slot] = fields.lifeSeconds[slot]! - dt;
    if (fields.followHero[slot] === 1) {
      x[slot] = rt.snapshot.hero.x;
      z[slot] = rt.snapshot.hero.z;
    }
    fields.tickTimer[slot] = fields.tickTimer[slot]! - dt;
    if (fields.tickTimer[slot]! <= 0) {
      fields.tickTimer[slot] =
        fields.tickTimer[slot]! + fields.tickSeconds[slot]!;
      pulseField(rt, slot);
    }
    remainingRatio[slot] = Math.max(
      0,
      fields.lifeSeconds[slot]! / fields.durationSeconds[slot]!,
    );
    if (fields.lifeSeconds[slot]! <= 0) fields.removeAt(slot);
  }
}

export function isHeroInTelegraph(rt: SimRuntime, slot: number): boolean {
  const { buffer } = rt.telegraphs;
  const dx = rt.snapshot.hero.x - buffer.x[slot]!;
  const dz = rt.snapshot.hero.z - buffer.z[slot]!;
  const distance = Math.sqrt(dx * dx + dz * dz);
  const a = buffer.extentA[slot]!;
  const b = buffer.extentB[slot]!;
  const facing = buffer.facingRadians[slot]!;
  switch (TELEGRAPH_KINDS[buffer.shapeIndex[slot]!]!) {
    case "circle":
      return distance <= a + HERO_RADIUS_SU;
    case "ring":
      return (
        distance >= a - HERO_RADIUS_SU && distance <= b + HERO_RADIUS_SU
      );
    case "cone":
      return (
        distance <= a + HERO_RADIUS_SU && isInsideCone(dx, dz, facing, b)
      );
    case "line":
      return isInsideLine(dx, dz, facing, a, b + HERO_RADIUS_SU);
  }
}

function livingSourceSlot(rt: SimRuntime, slot: number): number {
  const source = rt.enemies.slotOfUid(rt.telegraphs.sourceUid[slot]!);
  return rt.enemies.isAlive(source) ? source : -1;
}

function telegraphSource(rt: SimRuntime, slot: number): DamageSource {
  const { telegraphs } = rt;
  const source = DAMAGE_SOURCES[telegraphs.sourceClass[slot]!]!;
  if (source === "boss" || telegraphs.affixTag[slot] === 0) return source;
  return "affix";
}

function resolveTelegraph(rt: SimRuntime, slot: number): void {
  const { telegraphs } = rt;
  const { buffer } = telegraphs;
  const hitHero =
    telegraphs.damage[slot]! > 0 &&
    isHeroInTelegraph(rt, slot) &&
    damageHeroFrom(
      rt,
      telegraphs.damage[slot]!,
      buffer.elementIndex[slot]!,
      telegraphs.sourceUid[slot]!,
      telegraphs.sourceKind[slot]!,
      telegraphSource(rt, slot),
    );
  const event = rt.events.emit("telegraphResolved");
  event.telegraphUid = buffer.uid[slot]!;
  event.hitHero = hitHero;
  event.x = buffer.x[slot]!;
  event.z = buffer.z[slot]!;
}

function finishTelegraph(rt: SimRuntime, slot: number): void {
  const { telegraphs } = rt;
  const { x, z, facingRadians, extentA } = telegraphs.buffer;
  resolveTelegraph(rt, slot);
  const source = livingSourceSlot(rt, slot);
  const originX = x[slot]!;
  const originZ = z[slot]!;
  const facing = facingRadians[slot]!;
  const radius = extentA[slot]!;
  const affixTag = telegraphs.affixTag[slot]!;
  telegraphs.removeAt(slot);
  if (source < 0) return;
  if (affixTag !== 0) {
    resolveAffixTelegraph(rt, source, affixTag, originX, originZ, radius);
    return;
  }
  const { behavior } = rt.hostiles[rt.enemies.buffer.kindIndex[source]!]!;
  behavior.onTelegraphResolved?.(rt, source, originX, originZ, facing);
}

export function updateTelegraphs(rt: SimRuntime): void {
  const { telegraphs, dt } = rt;
  for (let slot = telegraphs.count - 1; slot >= 0; slot -= 1) {
    const orphaned =
      telegraphs.requiresSource[slot] === 1 && livingSourceSlot(rt, slot) < 0;
    if (orphaned) {
      telegraphs.removeAt(slot);
      continue;
    }
    telegraphs.elapsedSeconds[slot] = telegraphs.elapsedSeconds[slot]! + dt;
    const progress = Math.min(
      1,
      telegraphs.elapsedSeconds[slot]! / telegraphs.durationSeconds[slot]!,
    );
    telegraphs.buffer.progress[slot] = progress;
    if (progress >= 1) finishTelegraph(rt, slot);
  }
}
