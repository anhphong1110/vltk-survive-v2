import { MAX_ACTIVE_ENEMIES } from "../../contracts/constants.ts";
import { ENTITY_FLAGS } from "../../contracts/snapshot.ts";
import { PICKUP_KINDS } from "../../contracts/simEvents.ts";
import { removeAndSplit, updateAffixes } from "../affixes.ts";
import { clampX, clampZ } from "../combat/spawns.ts";
import { isAnchored } from "../enemies/lunge.ts";
import { MAX_HOSTILE_ATTACKS } from "../pools/enemyPool.ts";
import type { SimRuntime } from "../state.ts";

const SEPARATION_STRENGTH = 0.25;
const XP_PICKUP_OFFSET_SU = 8;

export function rebuildEnemyGrid(rt: SimRuntime): void {
  const { grid, enemies } = rt;
  const { x, z, radius } = enemies.buffer;
  grid.clear();
  for (let slot = 0; slot < enemies.count; slot += 1) {
    if (enemies.hp[slot]! > 0) {
      grid.insert(slot, x[slot]!, z[slot]!, radius[slot]!);
    }
  }
}

function countDown(column: Float32Array, index: number, dt: number): void {
  column[index] = Math.max(0, column[index]! - dt);
}

function attackRate(rt: SimRuntime, slot: number): number {
  const { status } = rt.enemies;
  if (status.numbSeconds[slot]! <= 0) return 1;
  return status.numbRate[slot]!;
}

function tickTimers(rt: SimRuntime, slot: number): void {
  const { enemies, dt } = rt;
  const attackDt = dt * attackRate(rt, slot);
  countDown(enemies.status.numbSeconds, slot, dt);
  countDown(enemies.attackCooldown, slot, attackDt);
  countDown(enemies.windupSeconds, slot, dt);
  countDown(enemies.slowSeconds, slot, dt);
  countDown(enemies.stunSeconds, slot, dt);
  countDown(enemies.hitSeconds, slot, dt);
  countDown(enemies.contactCooldown, slot, attackDt);
  countDown(enemies.actionSeconds, slot, dt);
  countDown(enemies.guardSeconds, slot, dt);
  countDown(enemies.markLockSeconds, slot, dt);
  countDown(enemies.transitionCapSeconds, slot, dt);
  const first = slot * MAX_HOSTILE_ATTACKS;
  for (let index = first; index < first + MAX_HOSTILE_ATTACKS; index += 1) {
    countDown(enemies.cooldownsByAttack, index, attackDt);
  }
}

function advanceBossPhase(rt: SimRuntime, slot: number): void {
  const { enemies } = rt;
  const boss = rt.hostiles[enemies.buffer.kindIndex[slot]!]!;
  if (!("phaseThresholds" in boss)) return;
  const previous = enemies.bossPhase[slot]!;
  let phase = previous;
  while (
    phase < boss.phaseThresholds.length &&
    enemies.buffer.hpRatio[slot]! <= boss.phaseThresholds[phase]!
  ) {
    phase += 1;
  }
  if (phase === previous) return;
  enemies.bossPhase[slot] = phase;
  boss.onPhaseChange?.(rt, slot, phase, previous);
  const event = rt.events.emit("bossPhaseChanged");
  event.enemyUid = enemies.buffer.uid[slot]!;
  event.bossId = boss.id;
  event.phaseIndex = phase;
  event.element = rt.enemyElement(slot);
}

export function advanceBossPhases(rt: SimRuntime): void {
  const { enemies } = rt;
  for (let slot = 0; slot < enemies.count; slot += 1) {
    if (enemies.hp[slot]! > 0) advanceBossPhase(rt, slot);
  }
}

function separate(rt: SimRuntime, slot: number): void {
  if (isAnchored(rt.enemies, slot)) return;
  if (rt.enemies.affixWindupSeconds[slot]! > 0) return;
  const { x, z, radius, uid } = rt.enemies.buffer;
  const found = rt.queryCircle(x[slot]!, z[slot]!, radius[slot]!, rt.neighbors);
  for (let index = 0; index < found; index += 1) {
    const other = rt.neighbors[index]!;
    if (other === slot) continue;
    const dx = x[slot]! - x[other]!;
    const dz = z[slot]! - z[other]!;
    const distance = Math.sqrt(dx * dx + dz * dz);
    const overlap = radius[slot]! + radius[other]! - distance;
    if (overlap <= 0) continue;
    const push = overlap * SEPARATION_STRENGTH;
    if (distance > 0) {
      x[slot] = clampX(x[slot]! + (dx / distance) * push);
      z[slot] = clampZ(z[slot]! + (dz / distance) * push);
    } else {
      x[slot] = clampX(x[slot]! + (uid[slot]! > uid[other]! ? push : -push));
    }
  }
}

function composeFlags(rt: SimRuntime, slot: number): number {
  const { enemies } = rt;
  let flags = enemies.baseFlags[slot]!;
  if (enemies.windupSeconds[slot]! > 0) flags |= ENTITY_FLAGS.windup;
  if (enemies.slowSeconds[slot]! > 0) flags |= ENTITY_FLAGS.slowed;
  if (enemies.stunSeconds[slot]! > 0) flags |= ENTITY_FLAGS.stunned;
  if (enemies.hitSeconds[slot]! > 0) flags |= ENTITY_FLAGS.recentlyHit;
  if (enemies.guardSeconds[slot]! > 0) flags |= ENTITY_FLAGS.shielded;
  if (enemies.bleed.ticks[slot]! > 0) flags |= ENTITY_FLAGS.bleeding;
  if (
    enemies.burn.ticks[slot]! > 0 ||
    enemies.status.scorch.ticks[slot]! > 0
  ) {
    flags |= ENTITY_FLAGS.burning;
  }
  return flags;
}

export function updateEnemies(rt: SimRuntime): void {
  const { enemies } = rt;
  rebuildEnemyGrid(rt);
  const count = Math.min(enemies.count, MAX_ACTIVE_ENEMIES);
  for (let slot = 0; slot < count; slot += 1) {
    if (enemies.hp[slot]! <= 0) continue;
    tickTimers(rt, slot);
    advanceBossPhase(rt, slot);
    const definition = rt.hostiles[enemies.buffer.kindIndex[slot]!]!;
    if (enemies.stunSeconds[slot]! > 0) {
      definition.behavior.onStunned?.(rt, slot);
    } else {
      definition.behavior.update(rt, slot);
    }
    separate(rt, slot);
    updateAffixes(rt, slot);
  }
  for (let slot = 0; slot < enemies.count; slot += 1) {
    enemies.buffer.flags[slot] = composeFlags(rt, slot);
  }
}

function dropLoot(rt: SimRuntime, slot: number): void {
  const { enemies, pickups } = rt;
  const x = enemies.buffer.x[slot]!;
  const z = enemies.buffer.z[slot]!;
  if (enemies.countsTowardWave[slot] === 1) {
    const gold = rt.takeGoldShare();
    if (gold > 0) pickups.drop(PICKUP_KINDS.indexOf("gold"), x, z, gold);
  }
  const xp = rt.takeXpShare(enemies.xpReward[slot]!);
  if (xp > 0) {
    pickups.drop(PICKUP_KINDS.indexOf("xp"), x + XP_PICKUP_OFFSET_SU, z, xp);
  }
}

function reapDeaths(rt: SimRuntime): void {
  const { enemies } = rt;
  let reapedAny = true;
  while (reapedAny) {
    reapedAny = false;
    for (let slot = 0; slot < enemies.count; slot += 1) {
      if (enemies.hp[slot]! > 0 || enemies.reaped[slot] === 1) continue;
      enemies.reaped[slot] = 1;
      reapedAny = true;
      dropLoot(rt, slot);
      rt.hostiles[enemies.buffer.kindIndex[slot]!]!.behavior.onDeath?.(
        rt,
        slot,
      );
    }
  }
}

export function removeDeadEnemies(rt: SimRuntime): void {
  const { enemies } = rt;
  reapDeaths(rt);
  for (let slot = enemies.count - 1; slot >= 0; slot -= 1) {
    if (enemies.hp[slot]! <= 0) removeAndSplit(rt, slot);
  }
}
