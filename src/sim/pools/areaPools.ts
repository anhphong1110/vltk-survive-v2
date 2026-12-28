import {
  MAX_ACTIVE_FIELDS,
  MAX_ACTIVE_TELEGRAPHS,
} from "../../contracts/constants.ts";
import type { SkillTag } from "../../contracts/skills.ts";
import type {
  FieldBuffer,
  TelegraphBuffer,
} from "../../contracts/snapshot.ts";
import { clearRow, moveRow, type Column } from "./columns.ts";

class AreaPool {
  private nextUid = 1;
  protected columns: readonly Column[] = [];

  constructor(
    private readonly area: {
      count: number;
      readonly capacity: number;
      readonly uid: Uint32Array;
    },
  ) {}

  get count(): number {
    return this.area.count;
  }

  add(): number {
    if (this.area.count >= this.area.capacity) return -1;
    const slot = this.area.count;
    this.area.count += 1;
    clearRow(this.columns, slot);
    this.area.uid[slot] = this.nextUid;
    this.nextUid += 1;
    return slot;
  }

  removeAt(slot: number): void {
    const last = this.area.count - 1;
    if (slot !== last) moveRow(this.columns, last, slot);
    this.area.count = last;
  }
}

export class FieldPool extends AreaPool {
  readonly lifeSeconds = new Float32Array(MAX_ACTIVE_FIELDS);
  readonly durationSeconds = new Float32Array(MAX_ACTIVE_FIELDS);
  readonly tickTimer = new Float32Array(MAX_ACTIVE_FIELDS);
  readonly tickSeconds = new Float32Array(MAX_ACTIVE_FIELDS);
  readonly damage = new Float32Array(MAX_ACTIVE_FIELDS);
  readonly skillIndex = new Int16Array(MAX_ACTIVE_FIELDS);
  readonly followHero = new Uint8Array(MAX_ACTIVE_FIELDS);
  readonly sourceUid = new Uint32Array(MAX_ACTIVE_FIELDS);
  readonly sourceKind = new Uint16Array(MAX_ACTIVE_FIELDS);
  readonly sourceClass = new Uint8Array(MAX_ACTIVE_FIELDS);
  readonly tags = new Array<readonly SkillTag[]>(MAX_ACTIVE_FIELDS);
  readonly castId = new Uint32Array(MAX_ACTIVE_FIELDS);

  constructor(readonly buffer: FieldBuffer) {
    super(buffer);
    this.columns = [
      buffer.uid,
      buffer.kindIndex,
      buffer.elementIndex,
      buffer.x,
      buffer.z,
      buffer.facingRadians,
      buffer.radius,
      buffer.remainingRatio,
      buffer.hostile,
      buffer.skillCode,
      this.lifeSeconds,
      this.durationSeconds,
      this.tickTimer,
      this.tickSeconds,
      this.damage,
      this.skillIndex,
      this.followHero,
      this.sourceUid,
      this.sourceKind,
      this.sourceClass,
      this.castId,
    ];
  }

  override removeAt(slot: number): void {
    this.tags[slot] = this.tags[this.count - 1]!;
    super.removeAt(slot);
  }
}

export class TelegraphPool extends AreaPool {
  readonly elapsedSeconds = new Float32Array(MAX_ACTIVE_TELEGRAPHS);
  readonly durationSeconds = new Float32Array(MAX_ACTIVE_TELEGRAPHS);
  readonly damage = new Float32Array(MAX_ACTIVE_TELEGRAPHS);
  readonly sourceUid = new Uint32Array(MAX_ACTIVE_TELEGRAPHS);
  readonly sourceKind = new Uint16Array(MAX_ACTIVE_TELEGRAPHS);
  readonly sourceClass = new Uint8Array(MAX_ACTIVE_TELEGRAPHS);
  readonly requiresSource = new Uint8Array(MAX_ACTIVE_TELEGRAPHS);
  readonly affixTag = new Uint8Array(MAX_ACTIVE_TELEGRAPHS);

  constructor(readonly buffer: TelegraphBuffer) {
    super(buffer);
    this.columns = [
      buffer.uid,
      buffer.kindIndex,
      buffer.elementIndex,
      buffer.x,
      buffer.z,
      buffer.facingRadians,
      buffer.shapeIndex,
      buffer.extentA,
      buffer.extentB,
      buffer.progress,
      buffer.strikes,
      this.elapsedSeconds,
      this.durationSeconds,
      this.damage,
      this.sourceUid,
      this.sourceKind,
      this.requiresSource,
      this.affixTag,
      this.sourceClass,
    ];
  }
}
