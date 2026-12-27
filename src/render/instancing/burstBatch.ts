import { RingGeometry } from "three";
import type { EnemyBuffer } from "../../contracts/index.ts";
import { suToWorldUnits } from "../../contracts/index.ts";
import { yawFromFacing } from "../math.ts";
import {
  BURST_ATTRIBUTE,
  createBurstMaterial,
  SECTOR_ATTRIBUTE,
} from "../shaders/burst.ts";
import { TRANSPARENT_LAYERS } from "../shaders/stencilLayer.ts";
import { VFX_CUES } from "../vfx/vfxCues.ts";
import type { VfxCue } from "../vfx/vfxTypes.ts";
import { BurstPool } from "./burstPool.ts";
import { InstanceBatch } from "./instanceBatch.ts";
import { createElementPalette } from "./palette.ts";

export const MAX_ACTIVE_BURSTS = 48;
export const MAX_ACTIVE_CUES = 8;
export const DEFAULT_BURST_MS = 320;

const BURST_HEIGHT = 0.05;

function isPriorityCue(cue: VfxCue): boolean {
  return (
    cue.style === "pulse" || cue.style === "shatter" || cue.style === "swap"
  );
}

export class BurstBatch {
  readonly batch = new InstanceBatch({
    name: "bursts",
    geometry: new RingGeometry(0.36, 1, 48).rotateX(-Math.PI / 2),
    material: createBurstMaterial(),
    capacity: MAX_ACTIVE_BURSTS + MAX_ACTIVE_CUES,
    tinted: true,
  });
  reducedMotion = false;
  private readonly states = this.batch.addAttribute(BURST_ATTRIBUTE, 4);
  private readonly sectors = this.batch.addAttribute(SECTOR_ATTRIBUTE, 1);
  private readonly hits = new BurstPool(MAX_ACTIVE_BURSTS);
  private readonly cues = new BurstPool(MAX_ACTIVE_CUES);
  private readonly palette = createElementPalette();
  private count = 0;

  constructor() {
    this.batch.mesh.renderOrder = TRANSPARENT_LAYERS.burst.renderOrder;
  }

  spawn(
    xSu: number,
    zSu: number,
    radiusSu: number,
    elementIndex: number,
    nowMs: number,
    durationMs = DEFAULT_BURST_MS,
    cue: VfxCue = VFX_CUES.hit,
    followUid = 0,
  ): void {
    this.poolFor(cue).spawn(
      xSu,
      zSu,
      radiusSu,
      elementIndex,
      nowMs,
      durationMs,
      cue,
      this.reducedMotion,
      followUid,
    );
  }

  spawnSector(
    xSu: number,
    zSu: number,
    radiusSu: number,
    elementIndex: number,
    nowMs: number,
    durationMs: number,
    cue: VfxCue,
    facingRadians: number,
    halfAngleRadians: number,
  ): void {
    const pool = this.poolFor(cue);
    const slot = pool.spawn(
      xSu,
      zSu,
      radiusSu,
      elementIndex,
      nowMs,
      durationMs,
      cue,
      this.reducedMotion,
      0,
    );
    pool.shapeSector(slot, facingRadians, halfAngleRadians);
  }

  update(nowMs: number, enemies: EnemyBuffer): void {
    this.count = 0;
    this.writePool(this.cues, nowMs, enemies);
    this.writePool(this.hits, nowMs, enemies);
    this.batch.commit(this.count);
  }

  private poolFor(cue: VfxCue): BurstPool {
    return isPriorityCue(cue) ? this.cues : this.hits;
  }

  private writePool(
    pool: BurstPool,
    nowMs: number,
    enemies: EnemyBuffer,
  ): void {
    for (let back = 1; back <= pool.capacity; back += 1) {
      const slot = pool.slotFromNewest(back);
      const age = pool.ageRatio(slot, nowMs);
      if (age >= 1) continue;
      if (pool.followUid[slot] !== 0) this.follow(pool, slot, enemies);
      this.writeBurst(pool, slot, age);
    }
  }

  private follow(pool: BurstPool, slot: number, enemies: EnemyBuffer): void {
    const uid = pool.followUid[slot]!;
    for (let index = 0; index < enemies.count; index += 1) {
      if (enemies.uid[index] !== uid) continue;
      pool.x[slot] = suToWorldUnits(enemies.x[index]!);
      pool.z[slot] = suToWorldUnits(enemies.z[index]!);
      return;
    }
  }

  private writeBurst(pool: BurstPool, slot: number, age: number): void {
    const size = pool.size(slot, age);
    this.batch.position.set(pool.x[slot]!, BURST_HEIGHT, pool.z[slot]!);
    this.batch.scale.set(size, 1, size);
    this.batch.yaw = yawFromFacing(pool.facing[slot]!);
    this.batch.write(this.count);
    this.sectors[this.count] = pool.halfAngle[slot]!;
    this.batch.tint(this.count, this.palette, pool.element[slot]!);
    const offset = this.count * 4;
    this.states[offset] = pool.style[slot]!;
    this.states[offset + 1] = pool.layers[slot]!;
    this.states[offset + 2] = pool.alpha(slot, age);
    this.states[offset + 3] = pool.element[slot]!;
    this.count += 1;
  }
}
