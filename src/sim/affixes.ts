import {
  affixBit,
  ELITE_AFFIXES,
  hasAffix,
  type AffixId,
  type EnemyArchetype,
} from "../contracts/enemies.ts";
import type { EliteAffixRange } from "../contracts/powerCurve.ts";
import type { Rng } from "../contracts/rng.ts";
import { ENTITY_FLAGS } from "../contracts/snapshot.ts";
import { ELITE_AFFIX_CATALOG } from "../data/enemies/affixes.ts";
import { damageSourceIndex, enemyDamageSource } from "./combat/damageSource.ts";
import { placeEnemy, writeTelegraphShape } from "./combat/spawns.ts";
import { isAnchored } from "./enemies/lunge.ts";
import { ACTION } from "./enemies/profile.ts";
import { DAMAGE_WINDOW_TICKS, type EnemyPool } from "./pools/enemyPool.ts";
import type { SimRuntime } from "./state.ts";

type CastAffixId = "hoaHoan" | "hanSuong" | "phanChan";

const { hoGiap, tocHanh, phanTach, hoaHoan, hanSuong, lienKet, phanChan } =
  ELITE_AFFIX_CATALOG;

export const LINK_DAMAGE_SHARE = lienKet.params.sharedDamagePct;

export const FORBIDDEN_PAIRS: readonly (readonly [AffixId, AffixId])[] = [
  ["tanKhi", "hoGiap"],
  ["hoaHoan", "hanSuong"],
  ["hoaHoan", "phanChan"],
  ["hanSuong", "phanChan"],
];

const CONFLICT_MASKS = new Map<AffixId, number>(
  ELITE_AFFIXES.map((id) => [id, conflictsOf(id)]),
);

function conflictsOf(affix: AffixId): number {
  let mask = 0;
  for (const [first, second] of FORBIDDEN_PAIRS) {
    if (first === affix) mask |= affixBit(second);
    if (second === affix) mask |= affixBit(first);
  }
  return mask;
}

function isDrawable(
  id: AffixId,
  mask: number,
  wave: number,
  barred: number,
): boolean {
  return (
    !hasAffix(mask | barred, id) &&
    (mask & CONFLICT_MASKS.get(id)!) === 0 &&
    ELITE_AFFIX_CATALOG[id].firstWave <= wave
  );
}

function drawAffix(
  rng: Rng,
  pool: readonly AffixId[],
  mask: number,
  wave: number,
  barred: number,
): number {
  let total = 0;
  for (let index = 0; index < pool.length; index += 1) {
    const id = pool[index]!;
    if (isDrawable(id, mask, wave, barred)) {
      total += ELITE_AFFIX_CATALOG[id].spawnWeight;
    }
  }
  if (total <= 0) return 0;
  let ticket = rng.nextFloat() * total;
  let drawn = 0;
  for (let index = 0; index < pool.length && ticket >= 0; index += 1) {
    const id = pool[index]!;
    if (!isDrawable(id, mask, wave, barred)) continue;
    ticket -= ELITE_AFFIX_CATALOG[id].spawnWeight;
    drawn = affixBit(id);
  }
  return drawn;
}

export function rollAffixMask(
  rng: Rng,
  pool: readonly AffixId[],
  wave: number,
  { min, max }: EliteAffixRange,
  archetype?: EnemyArchetype,
  cap: number = max,
): number {
  if (pool.length === 0) return 0;
  const barred = archetype === "bomber" ? affixBit("phanTach") : 0;
  const high = Math.min(max, cap);
  const low = Math.min(min, high);
  const count = low === high ? low : rng.nextInt(low, high + 1);
  let mask = 0;
  for (let drawn = 0; drawn < count; drawn += 1) {
    mask |= drawAffix(rng, pool, mask, wave, barred);
  }
  return mask;
}

export function grantAffixes(
  rt: SimRuntime,
  slot: number,
  mask: number,
): void {
  const { enemies } = rt;
  enemies.buffer.affixMask[slot] = mask;
  if (hasAffix(mask, "hoGiap")) {
    enemies.armor[slot] = enemies.armor[slot]! + hoGiap.params.armorBonus;
  }
  if (hasAffix(mask, "tocHanh")) {
    enemies.speed[slot] =
      enemies.speed[slot]! * tocHanh.params.moveSpeedMultiplier;
  }
  if (hasAffix(mask, "hoaHoan")) {
    enemies.hoaHoanCooldown[slot] = hoaHoan.params.cooldownSeconds;
  }
  if (hasAffix(mask, "hanSuong")) {
    enemies.hanSuongCooldown[slot] = hanSuong.params.cooldownSeconds;
  }
}

export function rollEliteAffixes(
  rt: SimRuntime,
  slot: number,
  maxAffixes?: number,
): void {
  const pool = rt.waveSpec.affixPool;
  if (!rt.eliteWave || slot < 0 || pool === undefined) return;
  const kind = rt.hostiles[rt.enemies.buffer.kindIndex[slot]!]!;
  const archetype = "archetype" in kind ? kind.archetype : undefined;
  const mask = rollAffixMask(
    rt.rng,
    pool,
    rt.wave,
    rt.affixRange,
    archetype,
    maxAffixes,
  );
  grantAffixes(rt, slot, mask);
}

export function attackCooldownScale(enemies: EnemyPool, slot: number): number {
  return hasAffix(enemies.buffer.affixMask[slot]!, "tocHanh")
    ? tocHanh.params.attackCooldownMultiplier
    : 1;
}

function emitAffix(
  rt: SimRuntime,
  affixId: AffixId,
  enemyUid: number,
  x: number,
  z: number,
): void {
  const event = rt.events.emit("affixTriggered");
  event.enemyUid = enemyUid;
  event.affixId = affixId;
  event.x = x;
  event.z = z;
}

function emitFrom(rt: SimRuntime, slot: number, affixId: AffixId): void {
  const { uid, x, z } = rt.enemies.buffer;
  emitAffix(rt, affixId, uid[slot]!, x[slot]!, z[slot]!);
}

function isInLinkRange(
  enemies: EnemyPool,
  slot: number,
  other: number,
): boolean {
  const { x, z } = enemies.buffer;
  const dx = x[other]! - x[slot]!;
  const dz = z[other]! - z[slot]!;
  const range = lienKet.params.linkRange;
  return dx * dx + dz * dz <= range * range;
}

export function linkedPartnerSlot(enemies: EnemyPool, slot: number): number {
  const linked = enemies.linkPartnerUid[slot]!;
  if (linked === 0) return -1;
  const partner = enemies.slotOfUid(linked);
  if (!enemies.isAlive(partner)) return -1;
  if (enemies.linkPartnerUid[partner] !== enemies.buffer.uid[slot]) return -1;
  return isInLinkRange(enemies, slot, partner) ? partner : -1;
}

function unlink(enemies: EnemyPool, slot: number): void {
  const linked = enemies.linkPartnerUid[slot]!;
  if (linked === 0) return;
  enemies.linkPartnerUid[slot] = 0;
  const partner = enemies.slotOfUid(linked);
  if (partner < 0) return;
  if (enemies.linkPartnerUid[partner] === enemies.buffer.uid[slot]) {
    enemies.linkPartnerUid[partner] = 0;
  }
}

function dropStaleLink(enemies: EnemyPool, slot: number): void {
  if (enemies.linkPartnerUid[slot] === 0) return;
  if (linkedPartnerSlot(enemies, slot) < 0) unlink(enemies, slot);
}

function nearestFreeElite(enemies: EnemyPool, slot: number): number {
  const { x, z } = enemies.buffer;
  let best = -1;
  let bestDistanceSq = Infinity;
  for (let other = 0; other < enemies.count; other += 1) {
    if (other === slot || !enemies.isAlive(other)) continue;
    if ((enemies.baseFlags[other]! & ENTITY_FLAGS.elite) === 0) continue;
    if (!isInLinkRange(enemies, slot, other)) continue;
    const distanceSq =
      (x[other]! - x[slot]!) ** 2 + (z[other]! - z[slot]!) ** 2;
    if (distanceSq >= bestDistanceSq) continue;
    if (linkedPartnerSlot(enemies, other) >= 0) continue;
    best = other;
    bestDistanceSq = distanceSq;
  }
  return best;
}

function maintainLink(rt: SimRuntime, slot: number): void {
  const { enemies } = rt;
  if (enemies.linkPartnerUid[slot] !== 0) return;
  const partner = nearestFreeElite(enemies, slot);
  if (partner < 0) return;
  unlink(enemies, partner);
  enemies.linkPartnerUid[slot] = enemies.buffer.uid[partner]!;
  enemies.linkPartnerUid[partner] = enemies.buffer.uid[slot]!;
  emitFrom(rt, slot, "lienKet");
}

export function recordDamageTaken(
  enemies: EnemyPool,
  slot: number,
  amount: number,
  tick: number,
): void {
  if (!hasAffix(enemies.buffer.affixMask[slot]!, "phanChan")) return;
  const index = slot * DAMAGE_WINDOW_TICKS + (tick % DAMAGE_WINDOW_TICKS);
  enemies.damageWindow[index] = enemies.damageWindow[index]! + amount;
}

function isShaken(enemies: EnemyPool, slot: number): boolean {
  const first = slot * DAMAGE_WINDOW_TICKS;
  let lost = 0;
  for (let index = first; index < first + DAMAGE_WINDOW_TICKS; index += 1) {
    lost += enemies.damageWindow[index]!;
  }
  return lost >= enemies.maxHp[slot]! * phanChan.params.triggerHpPct;
}

function affixTag(id: AffixId): number {
  return ELITE_AFFIXES.indexOf(id) + 1;
}

function castAffix(
  rt: SimRuntime,
  slot: number,
  id: CastAffixId,
  damageMultiplier: number,
): boolean {
  const { enemies, telegraphRequest: request } = rt;
  const { telegraph } = ELITE_AFFIX_CATALOG[id].params;
  const targeted = telegraph.anchor === "target";
  if (!targeted && isAnchored(enemies, slot)) return false;
  request.x = targeted ? rt.hero.x : enemies.buffer.x[slot]!;
  request.z = targeted ? rt.hero.z : enemies.buffer.z[slot]!;
  request.facingRadians = enemies.buffer.facingRadians[slot]!;
  writeTelegraphShape(request, telegraph.shape);
  request.durationSeconds = telegraph.durationSeconds;
  request.damage = enemies.damage[slot]! * damageMultiplier;
  request.requiresSource = true;
  const attackWindup = enemies.windupSeconds[slot]!;
  const mark = rt.spawnTelegraph(slot);
  if (mark < 0) return false;
  rt.telegraphs.affixTag[mark] = affixTag(id);
  if (!targeted) {
    enemies.affixWindupSeconds[slot] = rt.telegraphs.durationSeconds[mark]!;
  }
  enemies.windupSeconds[slot] = Math.max(
    attackWindup,
    enemies.windupSeconds[slot]!,
  );
  emitFrom(rt, slot, id);
  return true;
}

function castReadyAffixes(rt: SimRuntime, slot: number, mask: number): void {
  const { enemies } = rt;
  if (hasAffix(mask, "hoaHoan") && enemies.hoaHoanCooldown[slot]! <= 0) {
    const { damageMultiplier, cooldownSeconds } = hoaHoan.params;
    if (castAffix(rt, slot, "hoaHoan", damageMultiplier)) {
      enemies.hoaHoanCooldown[slot] = cooldownSeconds;
    }
  }
  if (hasAffix(mask, "hanSuong") && enemies.hanSuongCooldown[slot]! <= 0) {
    if (castAffix(rt, slot, "hanSuong", 0)) {
      enemies.hanSuongCooldown[slot] = hanSuong.params.cooldownSeconds;
    }
  }
  if (enemies.phanChanCharged[slot] === 1) {
    const { damageMultiplier, cooldownSeconds } = phanChan.params;
    if (castAffix(rt, slot, "phanChan", damageMultiplier)) {
      enemies.phanChanCooldown[slot] = cooldownSeconds;
      enemies.phanChanCharged[slot] = 0;
      enemies.clearDamageWindow(slot);
    }
  }
}

function chargePhanChan(enemies: EnemyPool, slot: number): void {
  if (enemies.phanChanCharged[slot] === 1) return;
  if (enemies.phanChanCooldown[slot]! > 0) return;
  if (isShaken(enemies, slot)) enemies.phanChanCharged[slot] = 1;
}

function canCast(enemies: EnemyPool, slot: number): boolean {
  return (
    enemies.stunSeconds[slot]! <= 0 &&
    enemies.guardSeconds[slot]! <= 0 &&
    enemies.behaviorState[slot] !== ACTION.lunge
  );
}

function countDown(column: Float32Array, slot: number, dt: number): void {
  column[slot] = Math.max(0, column[slot]! - dt);
}

export function updateAffixes(rt: SimRuntime, slot: number): void {
  const { enemies, dt } = rt;
  if (enemies.hp[slot]! <= 0) return;
  dropStaleLink(enemies, slot);
  const mask = enemies.buffer.affixMask[slot]!;
  if (mask === 0) return;
  countDown(enemies.hoaHoanCooldown, slot, dt);
  countDown(enemies.hanSuongCooldown, slot, dt);
  countDown(enemies.phanChanCooldown, slot, dt);
  countDown(enemies.affixWindupSeconds, slot, dt);
  if (hasAffix(mask, "lienKet")) maintainLink(rt, slot);
  if (hasAffix(mask, "phanChan")) chargePhanChan(enemies, slot);
  if (canCast(enemies, slot)) castReadyAffixes(rt, slot, mask);
  if (hasAffix(mask, "phanChan")) {
    const next = (rt.snapshot.tick + 1) % DAMAGE_WINDOW_TICKS;
    enemies.damageWindow[slot * DAMAGE_WINDOW_TICKS + next] = 0;
  }
}

export function resolveAffixTelegraph(
  rt: SimRuntime,
  sourceSlot: number,
  tag: number,
  x: number,
  z: number,
  radius: number,
): void {
  if (tag !== affixTag("hanSuong")) return;
  const request = rt.fieldRequest;
  const { fieldSeconds, tickSeconds, tickDamageMultiplier } = hanSuong.params;
  request.x = x;
  request.z = z;
  request.radius = radius;
  request.durationSeconds = fieldSeconds;
  request.tickSeconds = tickSeconds;
  request.damage = rt.enemies.damage[sourceSlot]! * tickDamageMultiplier;
  request.followHero = false;
  const field = rt.spawnHostileField(sourceSlot);
  const source = enemyDamageSource(rt, sourceSlot);
  if (field >= 0 && source !== "boss") {
    rt.fields.sourceClass[field] = damageSourceIndex("affix");
  }
}

function placeChild(
  rt: SimRuntime,
  kindIndex: number,
  x: number,
  z: number,
  hp: number,
  radius: number,
  damage: number,
): void {
  const child = placeEnemy(rt, kindIndex, x, z, hp, false);
  if (child < 0) return;
  const { enemies } = rt;
  enemies.buffer.radius[child] = radius;
  enemies.damage[child] = damage;
  enemies.xpReward[child] = 0;
  enemies.baseFlags[child] = enemies.baseFlags[child]! & ~ENTITY_FLAGS.elite;
  enemies.buffer.flags[child] = enemies.baseFlags[child]!;
}

export function removeAndSplit(rt: SimRuntime, slot: number): void {
  const { enemies } = rt;
  const { buffer } = enemies;
  if (!hasAffix(buffer.affixMask[slot]!, "phanTach")) {
    enemies.removeAt(slot);
    return;
  }
  const uid = buffer.uid[slot]!;
  const kindIndex = buffer.kindIndex[slot]!;
  const x = buffer.x[slot]!;
  const z = buffer.z[slot]!;
  const { childCount, childHpRatio } = phanTach.params;
  const hp = enemies.maxHp[slot]! * childHpRatio;
  const radius = buffer.radius[slot]! * phanTach.params.childRadiusMultiplier;
  const damage =
    enemies.damage[slot]! * phanTach.params.childDamageMultiplier;
  enemies.removeAt(slot);
  emitAffix(rt, "phanTach", uid, x, z);
  for (let index = 0; index < childCount; index += 1) {
    const angle = (index / childCount) * Math.PI * 2;
    const childX = x + Math.cos(angle) * radius;
    const childZ = z + Math.sin(angle) * radius;
    placeChild(rt, kindIndex, childX, childZ, hp, radius, damage);
  }
}
