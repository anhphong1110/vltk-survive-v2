import {
  FIXED_DT_SECONDS,
  MAX_ACTIVE_ENEMIES,
} from "../../contracts/constants.ts";
import type { EnemyBuffer } from "../../contracts/snapshot.ts";
import { ELITE_AFFIX_CATALOG } from "../../data/enemies/affixes.ts";
import { SkillStatusColumns } from "./skillStatusColumns.ts";
import { clearRow, moveRow, type Column } from "./columns.ts";
import { DotColumns } from "./dotColumns.ts";

export const MAX_HOSTILE_ATTACKS = 8;
export const DAMAGE_WINDOW_TICKS =
  Math.round(
    ELITE_AFFIX_CATALOG.phanChan.params.windowSeconds / FIXED_DT_SECONDS,
  ) + 1;

export class EnemyPool {
  readonly hp = new Float64Array(MAX_ACTIVE_ENEMIES);
  readonly maxHp = new Float64Array(MAX_ACTIVE_ENEMIES);
  readonly armor = new Float32Array(MAX_ACTIVE_ENEMIES);
  readonly speed = new Float32Array(MAX_ACTIVE_ENEMIES);
  readonly damage = new Float32Array(MAX_ACTIVE_ENEMIES);
  readonly xpReward = new Float32Array(MAX_ACTIVE_ENEMIES);
  readonly attackCooldown = new Float32Array(MAX_ACTIVE_ENEMIES);
  readonly windupSeconds = new Float32Array(MAX_ACTIVE_ENEMIES);
  readonly slowSeconds = new Float32Array(MAX_ACTIVE_ENEMIES);
  readonly slowFactor = new Float32Array(MAX_ACTIVE_ENEMIES);
  readonly trailSlowSeconds = new Float32Array(MAX_ACTIVE_ENEMIES);
  readonly bleed = new DotColumns();
  readonly burn = new DotColumns();
  readonly status = new SkillStatusColumns();
  readonly stunSeconds = new Float32Array(MAX_ACTIVE_ENEMIES);
  readonly hitSeconds = new Float32Array(MAX_ACTIVE_ENEMIES);
  readonly behaviorState = new Uint8Array(MAX_ACTIVE_ENEMIES);
  readonly memoryA = new Float32Array(MAX_ACTIVE_ENEMIES);
  readonly memoryB = new Float32Array(MAX_ACTIVE_ENEMIES);
  readonly bossPhase = new Uint8Array(MAX_ACTIVE_ENEMIES);
  readonly bodyIndex = new Uint8Array(MAX_ACTIVE_ENEMIES);
  readonly markLockSeconds = new Float32Array(MAX_ACTIVE_ENEMIES);
  readonly enraged = new Uint8Array(MAX_ACTIVE_ENEMIES);
  readonly transitionCapSeconds = new Float32Array(MAX_ACTIVE_ENEMIES);
  readonly transitionCapRemaining = new Float32Array(MAX_ACTIVE_ENEMIES);
  readonly countsTowardWave = new Uint8Array(MAX_ACTIVE_ENEMIES);
  readonly subWaveTag = new Uint8Array(MAX_ACTIVE_ENEMIES);
  readonly baseFlags = new Uint16Array(MAX_ACTIVE_ENEMIES);
  readonly reaped = new Uint8Array(MAX_ACTIVE_ENEMIES);
  readonly contactCooldown = new Float32Array(MAX_ACTIVE_ENEMIES);
  readonly actionSeconds = new Float32Array(MAX_ACTIVE_ENEMIES);
  readonly actionAttack = new Uint8Array(MAX_ACTIVE_ENEMIES);
  readonly marksPlaced = new Uint8Array(MAX_ACTIVE_ENEMIES);
  readonly marksPending = new Uint8Array(MAX_ACTIVE_ENEMIES);
  readonly lungeRemaining = new Float32Array(MAX_ACTIVE_ENEMIES);
  readonly lungeConnected = new Uint8Array(MAX_ACTIVE_ENEMIES);
  readonly lungeWindup = new Uint8Array(MAX_ACTIVE_ENEMIES);
  readonly lungeOriginX = new Float32Array(MAX_ACTIVE_ENEMIES);
  readonly lungeOriginZ = new Float32Array(MAX_ACTIVE_ENEMIES);
  readonly guardSeconds = new Float32Array(MAX_ACTIVE_ENEMIES);
  readonly guardReduction = new Float32Array(MAX_ACTIVE_ENEMIES);
  readonly summonerUid = new Uint32Array(MAX_ACTIVE_ENEMIES);
  readonly hoaHoanCooldown = new Float32Array(MAX_ACTIVE_ENEMIES);
  readonly hanSuongCooldown = new Float32Array(MAX_ACTIVE_ENEMIES);
  readonly phanChanCooldown = new Float32Array(MAX_ACTIVE_ENEMIES);
  readonly phanChanCharged = new Uint8Array(MAX_ACTIVE_ENEMIES);
  readonly affixWindupSeconds = new Float32Array(MAX_ACTIVE_ENEMIES);
  readonly linkPartnerUid = new Uint32Array(MAX_ACTIVE_ENEMIES);
  readonly cooldownsByAttack = new Float32Array(
    MAX_ACTIVE_ENEMIES * MAX_HOSTILE_ATTACKS,
  );
  readonly damageWindow = new Float64Array(
    MAX_ACTIVE_ENEMIES * DAMAGE_WINDOW_TICKS,
  );
  private readonly columns: readonly Column[];
  private nextUid = 1;

  constructor(readonly buffer: EnemyBuffer) {
    this.columns = [
      buffer.uid,
      buffer.kindIndex,
      buffer.elementIndex,
      buffer.x,
      buffer.z,
      buffer.facingRadians,
      buffer.previousX,
      buffer.previousZ,
      buffer.radius,
      buffer.hpRatio,
      buffer.affixMask,
      buffer.flags,
      this.hp,
      this.maxHp,
      this.armor,
      this.speed,
      this.damage,
      this.xpReward,
      this.attackCooldown,
      this.windupSeconds,
      this.slowSeconds,
      this.slowFactor,
      this.stunSeconds,
      this.hitSeconds,
      this.behaviorState,
      this.memoryA,
      this.memoryB,
      this.bossPhase,
      this.bodyIndex,
      this.markLockSeconds,
      this.enraged,
      this.transitionCapSeconds,
      this.transitionCapRemaining,
      this.countsTowardWave,
      this.subWaveTag,
      this.baseFlags,
      this.reaped,
      this.contactCooldown,
      this.actionSeconds,
      this.actionAttack,
      this.marksPlaced,
      this.marksPending,
      this.lungeRemaining,
      this.lungeConnected,
      this.lungeWindup,
      this.lungeOriginX,
      this.lungeOriginZ,
      this.guardSeconds,
      this.guardReduction,
      this.summonerUid,
      this.hoaHoanCooldown,
      this.hanSuongCooldown,
      this.phanChanCooldown,
      this.phanChanCharged,
      this.affixWindupSeconds,
      this.linkPartnerUid,
      this.trailSlowSeconds,
      ...this.bleed.columns,
      ...this.burn.columns,
      ...this.status.columns,
    ];
  }

  get count(): number {
    return this.buffer.count;
  }

  get full(): boolean {
    return this.buffer.count >= this.buffer.capacity;
  }

  isAlive(slot: number): boolean {
    return slot >= 0 && slot < this.buffer.count && this.hp[slot]! > 0;
  }

  add(): number {
    if (this.full) return -1;
    const slot = this.buffer.count;
    this.buffer.count += 1;
    clearRow(this.columns, slot);
    this.cooldownsByAttack.fill(
      0,
      slot * MAX_HOSTILE_ATTACKS,
      (slot + 1) * MAX_HOSTILE_ATTACKS,
    );
    this.clearDamageWindow(slot);
    this.buffer.uid[slot] = this.nextUid;
    this.nextUid += 1;
    return slot;
  }

  removeAt(slot: number): void {
    const last = this.buffer.count - 1;
    if (slot !== last) {
      moveRow(this.columns, last, slot);
      this.cooldownsByAttack.copyWithin(
        slot * MAX_HOSTILE_ATTACKS,
        last * MAX_HOSTILE_ATTACKS,
        (last + 1) * MAX_HOSTILE_ATTACKS,
      );
      this.damageWindow.copyWithin(
        slot * DAMAGE_WINDOW_TICKS,
        last * DAMAGE_WINDOW_TICKS,
        (last + 1) * DAMAGE_WINDOW_TICKS,
      );
    }
    this.buffer.count = last;
  }

  clearDamageWindow(slot: number): void {
    this.damageWindow.fill(
      0,
      slot * DAMAGE_WINDOW_TICKS,
      (slot + 1) * DAMAGE_WINDOW_TICKS,
    );
  }

  slotOfUid(uid: number): number {
    for (let slot = 0; slot < this.buffer.count; slot += 1) {
      if (this.buffer.uid[slot] === uid) return slot;
    }
    return -1;
  }
}
