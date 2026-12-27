import { DAMAGE_SOURCES, type DamageSource } from "../../contracts/run.ts";
import { ENTITY_FLAGS } from "../../contracts/snapshot.ts";
import type { SimRuntime } from "../state.ts";

export function damageSourceIndex(source: DamageSource): number {
  return DAMAGE_SOURCES.indexOf(source);
}

export function enemyDamageSource(rt: SimRuntime, slot: number): DamageSource {
  const flags = rt.enemies.baseFlags[slot]!;
  if ((flags & ENTITY_FLAGS.boss) !== 0) return "boss";
  return (flags & ENTITY_FLAGS.elite) !== 0 ? "elite" : "normal";
}
