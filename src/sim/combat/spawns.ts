import {
  EARLY_TELEGRAPH_LAST_WAVE,
  MIN_EARLY_TELEGRAPH_SECONDS,
  TELEGRAPH_KINDS,
  type TelegraphShape,
} from "../../contracts/combat.ts";
import { ARENA_BOUNDS } from "../../contracts/constants.ts";
import { ELEMENTS } from "../../contracts/elements.ts";
import {
  ACTIVE_SKILL_ORDER,
  type ActiveSkillId,
} from "../../contracts/skills.ts";
import { ENTITY_FLAGS } from "../../contracts/snapshot.ts";
import type { SimRuntime } from "../state.ts";
import type { HitSource, TelegraphRequest } from "../definitions.ts";
import { MAX_PIERCE_HITS } from "../pools/projectilePool.ts";
import { damageSourceIndex, enemyDamageSource } from "./damageSource.ts";

const MIN_FIELD_TICK_SECONDS = 0.05;

export function clampX(x: number): number {
  return Math.min(ARENA_BOUNDS.maxX, Math.max(ARENA_BOUNDS.minX, x));
}

export function clampZ(z: number): number {
  return Math.min(ARENA_BOUNDS.maxZ, Math.max(ARENA_BOUNDS.minZ, z));
}

export function placeEnemy(
  rt: SimRuntime,
  kindIndex: number,
  x: number,
  z: number,
  hp: number,
  countsTowardWave: boolean,
): number {
  const { enemies } = rt;
  const slot = enemies.add();
  if (slot < 0) return slot;
  const definition = rt.hostiles[kindIndex]!;
  const { buffer } = enemies;
  buffer.kindIndex[slot] = kindIndex;
  buffer.elementIndex[slot] = ELEMENTS.indexOf(definition.element);
  buffer.x[slot] = clampX(x);
  buffer.z[slot] = clampZ(z);
  buffer.previousX[slot] = buffer.x[slot]!;
  buffer.previousZ[slot] = buffer.z[slot]!;
  buffer.radius[slot] = definition.radius;
  buffer.hpRatio[slot] = 1;
  enemies.hp[slot] = hp;
  enemies.maxHp[slot] = hp;
  enemies.armor[slot] = definition.armor;
  enemies.speed[slot] = definition.moveSpeed * rt.speedScale;
  enemies.damage[slot] = rt.enemyDamage;
  enemies.xpReward[slot] = definition.xpReward;
  enemies.countsTowardWave[slot] = countsTowardWave ? 1 : 0;
  const isBoss = "phaseThresholds" in definition;
  if (isBoss) enemies.baseFlags[slot] = ENTITY_FLAGS.boss;
  else if (rt.eliteWave) enemies.baseFlags[slot] = ENTITY_FLAGS.elite;
  buffer.flags[slot] = enemies.baseFlags[slot]!;
  const event = rt.events.emit("enemySpawned");
  event.enemyUid = buffer.uid[slot]!;
  event.kindId = definition.id;
  event.x = buffer.x[slot]!;
  event.z = buffer.z[slot]!;
  definition.behavior.onSpawn?.(rt, slot);
  return slot;
}

function addProjectile(
  rt: SimRuntime,
  elementIndex: number,
  effectIndex: number,
): number {
  const { projectiles, projectileRequest: request } = rt;
  const slot = projectiles.add();
  if (slot < 0) return slot;
  const { buffer } = projectiles;
  buffer.kindIndex[slot] = effectIndex;
  buffer.elementIndex[slot] = elementIndex;
  buffer.x[slot] = request.x;
  buffer.z[slot] = request.z;
  buffer.previousX[slot] = request.x;
  buffer.previousZ[slot] = request.z;
  buffer.facingRadians[slot] = request.directionRadians;
  buffer.radius[slot] = request.radius;
  projectiles.velocityX[slot] =
    Math.cos(request.directionRadians) * request.speed;
  projectiles.velocityZ[slot] =
    Math.sin(request.directionRadians) * request.speed;
  projectiles.lifeSeconds[slot] = request.lifeSeconds;
  projectiles.damage[slot] = request.damage;
  projectiles.splashRadius[slot] = request.splashRadius;
  projectiles.pierce[slot] = Math.min(request.pierce, MAX_PIERCE_HITS - 1);
  return slot;
}

function skillPierceBonus(rt: SimRuntime, source: HitSource): number {
  const { active } = rt.skillBar;
  for (let index = 0; index < active.length; index += 1) {
    const slot = active[index]!;
    if (slot.skillId === source.skillId) return slot.params.pierce;
  }
  return 0;
}

export function addSkillProjectile(rt: SimRuntime, source: HitSource): number {
  const skillIndex = rt.skillIndexOf(source.skillId);
  const slot = addProjectile(
    rt,
    ELEMENTS.indexOf(source.element),
    skillIndex,
  );
  if (slot < 0) return slot;
  rt.projectiles.pierce[slot] = Math.min(
    rt.projectiles.pierce[slot]! + skillPierceBonus(rt, source),
    MAX_PIERCE_HITS - 1,
  );
  rt.projectiles.skillIndex[slot] = skillIndex;
  rt.projectiles.tags[slot] = source.tags;
  rt.projectiles.castId[slot] = rt.activeCast;
  rt.projectiles.rangeScale[slot] = 1;
  rt.projectiles.radiusScale[slot] = 1;
  return slot;
}

export function addHostileProjectile(
  rt: SimRuntime,
  sourceSlot: number,
): number {
  const { buffer } = rt.enemies;
  const kindIndex = buffer.kindIndex[sourceSlot]!;
  const slot = addProjectile(
    rt,
    buffer.elementIndex[sourceSlot]!,
    rt.hostileEffectIndex(kindIndex),
  );
  if (slot < 0) return slot;
  rt.projectiles.buffer.hostile[slot] = 1;
  rt.projectiles.passive[slot] = 0;
  rt.projectiles.skillIndex[slot] = -1;
  rt.projectiles.sourceUid[slot] = buffer.uid[sourceSlot]!;
  rt.projectiles.sourceKind[slot] = kindIndex;
  rt.projectiles.sourceClass[slot] = damageSourceIndex(
    enemyDamageSource(rt, sourceSlot),
  );
  return slot;
}

function addField(
  rt: SimRuntime,
  elementIndex: number,
  effectIndex: number,
): number {
  const { fields, fieldRequest: request } = rt;
  const slot = fields.add();
  if (slot < 0) return slot;
  const { buffer } = fields;
  buffer.kindIndex[slot] = effectIndex;
  buffer.elementIndex[slot] = elementIndex;
  buffer.x[slot] = request.x;
  buffer.z[slot] = request.z;
  buffer.radius[slot] = request.radius;
  buffer.remainingRatio[slot] = 1;
  fields.lifeSeconds[slot] = request.durationSeconds;
  fields.durationSeconds[slot] = request.durationSeconds;
  fields.tickSeconds[slot] = Math.max(request.tickSeconds, MIN_FIELD_TICK_SECONDS);
  fields.damage[slot] = request.damage;
  fields.followHero[slot] = request.followHero ? 1 : 0;
  return slot;
}

export function addSkillField(rt: SimRuntime, source: HitSource): number {
  const skillIndex = rt.skillIndexOf(source.skillId);
  const slot = addField(rt, ELEMENTS.indexOf(source.element), skillIndex);
  if (slot < 0) return slot;
  rt.fields.skillIndex[slot] = skillIndex;
  rt.fields.buffer.skillCode[slot] =
    ACTIVE_SKILL_ORDER.indexOf(source.skillId as ActiveSkillId) + 1;
  rt.fields.tags[slot] = source.tags;
  rt.fields.castId[slot] = rt.activeCast;
  return slot;
}

export function addHostileField(rt: SimRuntime, sourceSlot: number): number {
  const { buffer } = rt.enemies;
  const kindIndex = buffer.kindIndex[sourceSlot]!;
  const slot = addField(
    rt,
    buffer.elementIndex[sourceSlot]!,
    rt.hostileEffectIndex(kindIndex),
  );
  if (slot < 0) return slot;
  rt.fields.buffer.hostile[slot] = 1;
  rt.fields.skillIndex[slot] = -1;
  rt.fields.tickTimer[slot] = rt.fields.tickSeconds[slot]!;
  rt.fields.sourceUid[slot] = buffer.uid[sourceSlot]!;
  rt.fields.sourceKind[slot] = kindIndex;
  rt.fields.sourceClass[slot] = damageSourceIndex(
    enemyDamageSource(rt, sourceSlot),
  );
  return slot;
}

export function writeTelegraphShape(
  request: TelegraphRequest,
  shape: TelegraphShape,
): void {
  request.shape = shape.kind;
  switch (shape.kind) {
    case "circle":
      request.extentA = shape.radius;
      request.extentB = 0;
      return;
    case "ring":
      request.extentA = shape.innerRadius;
      request.extentB = shape.outerRadius;
      return;
    case "cone":
      request.extentA = shape.radius;
      request.extentB = shape.halfAngleRadians;
      return;
    case "line":
      request.extentA = shape.length;
      request.extentB = shape.halfWidth;
  }
}

export function addTelegraph(rt: SimRuntime, sourceSlot: number): number {
  const { telegraphs, telegraphRequest: request } = rt;
  const requiresSource = request.requiresSource;
  request.requiresSource = false;
  const slot = telegraphs.add();
  if (slot < 0) return slot;
  const enemy = rt.enemies.buffer;
  const kindIndex = enemy.kindIndex[sourceSlot]!;
  const { buffer } = telegraphs;
  const duration =
    rt.wave <= EARLY_TELEGRAPH_LAST_WAVE
      ? Math.max(request.durationSeconds, MIN_EARLY_TELEGRAPH_SECONDS)
      : request.durationSeconds;
  buffer.kindIndex[slot] = rt.hostileEffectIndex(kindIndex);
  buffer.elementIndex[slot] = enemy.elementIndex[sourceSlot]!;
  buffer.x[slot] = request.x;
  buffer.z[slot] = request.z;
  buffer.facingRadians[slot] = request.facingRadians;
  buffer.shapeIndex[slot] = TELEGRAPH_KINDS.indexOf(request.shape);
  buffer.extentA[slot] = request.extentA;
  buffer.extentB[slot] = request.extentB;
  telegraphs.durationSeconds[slot] = duration;
  telegraphs.damage[slot] = request.damage;
  buffer.strikes[slot] = request.damage > 0 ? 1 : 0;
  telegraphs.sourceUid[slot] = enemy.uid[sourceSlot]!;
  telegraphs.sourceKind[slot] = kindIndex;
  telegraphs.sourceClass[slot] = damageSourceIndex(
    enemyDamageSource(rt, sourceSlot),
  );
  telegraphs.requiresSource[slot] = requiresSource ? 1 : 0;
  rt.enemies.windupSeconds[sourceSlot] = duration;
  const event = rt.events.emit("telegraphStarted");
  event.telegraphUid = buffer.uid[slot]!;
  event.sourceUid = telegraphs.sourceUid[slot]!;
  event.durationSeconds = duration;
  event.x = request.x;
  event.z = request.z;
  return slot;
}

export function removeTelegraphsFrom(
  rt: SimRuntime,
  sourceUid: number,
  keepAffixes: boolean,
): void {
  const { telegraphs } = rt;
  for (let slot = telegraphs.count - 1; slot >= 0; slot -= 1) {
    if (telegraphs.sourceUid[slot] !== sourceUid) continue;
    if (keepAffixes && telegraphs.affixTag[slot] !== 0) continue;
    telegraphs.removeAt(slot);
  }
}
