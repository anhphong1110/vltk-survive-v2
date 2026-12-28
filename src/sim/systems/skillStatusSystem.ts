import type { SkillId } from "../../contracts/skills.ts";
import { dealDirect } from "../combat/strikes.ts";
import type { HitSource } from "../definitions.ts";
import { REACTIVE_CAST } from "../legendary/casts.ts";
import { tickDot } from "../legendary/dot.ts";
import { attuneSeal, SCORCH_TICK_SECONDS } from "../skills/statuses.ts";
import type { SimRuntime, Writable } from "../state.ts";

const TIMER_EPSILON = 1e-6;
const SEAL_SPREAD_RANGE_SU = 200;
const BOLT_CUE_SCALE = 0.35;

const hit: Writable<HitSource> = {
  skillId: "chuTuocAn",
  element: "hoa",
  tags: [],
  damage: 0,
  aoeRadius: null,
};
const boltTarget = new Uint16Array(1);

function prepareHit(
  rt: SimRuntime,
  skillId: SkillId,
  damage: number,
  aoeRadius: number | null,
): void {
  const definition = rt.skillDefinitions[rt.skillIndexOf(skillId)]!;
  hit.skillId = skillId;
  hit.element = definition.element;
  hit.tags = definition.tags;
  hit.damage = damage;
  hit.aoeRadius = aoeRadius;
}

function announceImpact(
  rt: SimRuntime,
  slot: number,
  radiusScale: number,
): void {
  const event = rt.events.emit("skillStrikeLanded");
  event.skillId = hit.skillId;
  event.x = rt.enemies.buffer.x[slot]!;
  event.z = rt.enemies.buffer.z[slot]!;
  event.radiusScale = radiusScale;
}

function nearestOther(
  rt: SimRuntime,
  origin: number,
  range: number,
  unsealedOnly: boolean,
): number {
  const { enemies } = rt;
  const { x, z } = enemies.buffer;
  let best = -1;
  let bestDistance = range * range;
  for (let slot = 0; slot < enemies.count; slot += 1) {
    if (slot === origin || enemies.hp[slot]! <= 0) continue;
    if (unsealedOnly && enemies.status.sealSeconds[slot]! > 0) continue;
    const dx = x[slot]! - x[origin]!;
    const dz = z[slot]! - z[origin]!;
    const distance = dx * dx + dz * dz;
    if (distance > bestDistance) continue;
    best = slot;
    bestDistance = distance;
  }
  return best;
}

function spreadSeal(rt: SimRuntime, origin: number): void {
  const { status } = rt.enemies;
  const share = status.sealSpreadPct[origin]!;
  for (let spread = 0; spread < status.sealSpread[origin]!; spread += 1) {
    const slot = nearestOther(rt, origin, SEAL_SPREAD_RANGE_SU, true);
    if (slot < 0) return;
    status.sealSeconds[slot] = status.sealDelay[origin]!;
    status.sealDelay[slot] = status.sealDelay[origin]!;
    status.sealDamage[slot] = status.sealDamage[origin]! * share;
    status.sealAccum[slot] = 0;
    status.sealBasePct[slot] = status.sealBasePct[origin]!;
    status.sealCounterPct[slot] = status.sealCounterPct[origin]!;
    status.sealCounterElement[slot] = status.sealCounterElement[origin]!;
    status.sealCast[slot] = status.sealCast[origin]!;
    attuneSeal(rt, slot);
    status.sealRadius[slot] = status.sealRadius[origin]!;
    status.sealSpread[slot] = 0;
  }
}

function prepareSealHit(rt: SimRuntime, slot: number): void {
  const { status } = rt.enemies;
  prepareHit(
    rt,
    "chuTuocAn",
    status.sealDamage[slot]!,
    status.sealRadius[slot]!,
  );
  const { active } = rt.skillBar;
  for (let index = 0; index < active.length; index += 1) {
    const cast = active[index]!;
    if (cast.skillId !== hit.skillId) continue;
    hit.tags = cast.definition.formFor?.(cast).tags ?? cast.tags;
    return;
  }
}

function detonateSeal(rt: SimRuntime, slot: number): void {
  const { status, buffer } = rt.enemies;
  const echo = status.sealAccum[slot]! * status.sealEcho[slot]!;
  const radius = status.sealRadius[slot]!;
  status.sealSeconds[slot] = 0;
  prepareSealHit(rt, slot);
  rt.activeCast = status.sealCast[slot]!;
  announceImpact(rt, slot, 1);
  rt.strikeCircle(buffer.x[slot]!, buffer.z[slot]!, radius, hit);
  if (echo > 0) dealDirect(rt, slot, echo, hit);
  rt.activeCast = REACTIVE_CAST;
  if (rt.enemies.hp[slot]! <= 0) spreadSeal(rt, slot);
}

function releaseBolt(rt: SimRuntime, slot: number): void {
  const { status } = rt.enemies;
  status.stormSeconds[slot] = 0;
  const target = nearestOther(rt, slot, status.stormRange[slot]!, false);
  if (target < 0) return;
  prepareHit(rt, "thienLoiVong", status.stormDamage[slot]!, null);
  announceImpact(rt, target, BOLT_CUE_SCALE);
  boltTarget[0] = target;
  rt.strikeSequence(boltTarget, 1, hit);
}

function countDownSeals(rt: SimRuntime): void {
  const { sealSeconds } = rt.enemies.status;
  for (let slot = 0; slot < rt.enemies.count; slot += 1) {
    if (sealSeconds[slot]! <= 0) continue;
    sealSeconds[slot] = Math.max(TIMER_EPSILON, sealSeconds[slot]! - rt.dt);
  }
}

function resolveDue(rt: SimRuntime): boolean {
  const { enemies } = rt;
  const { status } = enemies;
  let resolved = false;
  for (let slot = 0; slot < enemies.count; slot += 1) {
    const dead = enemies.hp[slot]! <= 0;
    const seal = status.sealSeconds[slot]!;
    if (seal > 0 && (dead || seal <= TIMER_EPSILON * 2)) {
      detonateSeal(rt, slot);
      resolved = true;
    }
    if (dead && status.stormSeconds[slot]! > 0) {
      releaseBolt(rt, slot);
      resolved = true;
    }
  }
  return resolved;
}

function fadeStorm(rt: SimRuntime): void {
  const { stormSeconds } = rt.enemies.status;
  for (let slot = 0; slot < rt.enemies.count; slot += 1) {
    stormSeconds[slot] = Math.max(0, stormSeconds[slot]! - rt.dt);
  }
}

export function updateSkillStatuses(rt: SimRuntime): void {
  tickDot(rt, rt.enemies.status.scorch, SCORCH_TICK_SECONDS);
  countDownSeals(rt);
  rt.activeCast = REACTIVE_CAST;
  while (resolveDue(rt));
  rt.activeCast = 0;
  fadeStorm(rt);
}
