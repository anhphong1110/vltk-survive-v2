import { MAX_ACTIVE_PROJECTILES } from "../../contracts/constants.ts";
import type { SkillTag } from "../../contracts/skills.ts";
import type { ProjectileBuffer } from "../../contracts/snapshot.ts";
import { clearRow, moveRow, type Column } from "./columns.ts";

export const MAX_PIERCE_HITS = 8;

export class ProjectilePool {
  readonly velocityX = new Float32Array(MAX_ACTIVE_PROJECTILES);
  readonly velocityZ = new Float32Array(MAX_ACTIVE_PROJECTILES);
  readonly lifeSeconds = new Float32Array(MAX_ACTIVE_PROJECTILES);
  readonly damage = new Float32Array(MAX_ACTIVE_PROJECTILES);
  readonly splashRadius = new Float32Array(MAX_ACTIVE_PROJECTILES);
  readonly pierce = new Uint8Array(MAX_ACTIVE_PROJECTILES);
  readonly hitCount = new Uint8Array(MAX_ACTIVE_PROJECTILES);
  readonly passive: Uint8Array;
  readonly skillIndex = new Int16Array(MAX_ACTIVE_PROJECTILES);
  readonly sourceUid = new Uint32Array(MAX_ACTIVE_PROJECTILES);
  readonly sourceKind = new Uint16Array(MAX_ACTIVE_PROJECTILES);
  readonly sourceClass = new Uint8Array(MAX_ACTIVE_PROJECTILES);
  readonly tags = new Array<readonly SkillTag[]>(MAX_ACTIVE_PROJECTILES);
  readonly castId = new Uint32Array(MAX_ACTIVE_PROJECTILES);
  readonly rangeScale = new Float32Array(MAX_ACTIVE_PROJECTILES);
  readonly radiusScale = new Float32Array(MAX_ACTIVE_PROJECTILES);
  readonly durationSeconds = new Float64Array(MAX_ACTIVE_PROJECTILES);
  readonly bladeCount = new Uint8Array(MAX_ACTIVE_PROJECTILES);
  private readonly hitUids = new Uint32Array(
    MAX_ACTIVE_PROJECTILES * MAX_PIERCE_HITS,
  );
  private readonly columns: readonly Column[];
  private nextUid = 1;

  constructor(readonly buffer: ProjectileBuffer) {
    this.passive = buffer.passive;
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
      buffer.hostile,
      this.velocityX,
      this.velocityZ,
      this.lifeSeconds,
      this.damage,
      this.splashRadius,
      this.pierce,
      this.hitCount,
      this.passive,
      this.skillIndex,
      this.sourceUid,
      this.sourceKind,
      this.sourceClass,
      this.castId,
      this.rangeScale,
      this.radiusScale,
      this.durationSeconds,
      this.bladeCount,
    ];
  }

  get count(): number {
    return this.buffer.count;
  }

  add(): number {
    if (this.buffer.count >= this.buffer.capacity) return -1;
    const slot = this.buffer.count;
    this.buffer.count += 1;
    clearRow(this.columns, slot);
    this.buffer.uid[slot] = this.nextUid;
    this.nextUid += 1;
    return slot;
  }

  hasHit(slot: number, uid: number): boolean {
    const start = slot * MAX_PIERCE_HITS;
    for (let index = 0; index < this.hitCount[slot]!; index += 1) {
      if (this.hitUids[start + index] === uid) return true;
    }
    return false;
  }

  recordHit(slot: number, uid: number): void {
    const count = this.hitCount[slot]!;
    this.hitUids[slot * MAX_PIERCE_HITS + count] = uid;
    this.hitCount[slot] = count + 1;
  }

  removeAt(slot: number): void {
    const last = this.buffer.count - 1;
    if (slot !== last) {
      moveRow(this.columns, last, slot);
      this.tags[slot] = this.tags[last]!;
      this.hitUids.copyWithin(
        slot * MAX_PIERCE_HITS,
        last * MAX_PIERCE_HITS,
        (last + 1) * MAX_PIERCE_HITS,
      );
    }
    this.buffer.count = last;
  }
}
