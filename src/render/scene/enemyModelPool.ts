import { Group } from "three";
import {
  ENTITY_FLAGS,
  MAX_ACTIVE_ENEMIES,
  suToWorldUnits,
} from "../../contracts/index.ts";
import type {
  EnemyBuffer,
  HostileKindId,
  WorldSnapshot,
} from "../../contracts/index.ts";
import {
  createModelInstance,
  disposeMaterials,
  disposeModel,
  setEmissive,
} from "../assets/modelResources.ts";
import type { ModelInstance } from "../assets/modelResources.ts";
import { interpolate, yawFromFacing } from "../math.ts";

const BASE_RADIUS_SU = 15;
const PHASE_PER_UID = 2.399963;
const MOVING_THRESHOLD_SU = 0.01;
const BOB_HEIGHT = 0.08;
const IDLE_BOB_HEIGHT = 0.02;
const MOVE_LEAN_RADIANS = 0.12;
const WINDUP_TILT_RADIANS = 0.18;
const HIT_TILT_RADIANS = 0.14;
const HIT_EMISSIVE_HEX = 0x999999;
const WINDUP_EMISSIVE_HEX = 0x661005;
const BOSS_EMISSIVE_HEX = 0x400540;
const ELITE_EMISSIVE_HEX = 0x403004;

interface Slot extends ModelInstance {
  readonly anchor: Group;
}

function emissiveFor(flags: number, flashing: boolean): number {
  if (flashing && flags & ENTITY_FLAGS.recentlyHit) return HIT_EMISSIVE_HEX;
  if (flags & ENTITY_FLAGS.windup) return WINDUP_EMISSIVE_HEX;
  if (flags & ENTITY_FLAGS.boss) return BOSS_EMISSIVE_HEX;
  return flags & ENTITY_FLAGS.elite ? ELITE_EMISSIVE_HEX : 0;
}

export class EnemyModelPool {
  readonly group = new Group();
  flashing = true;
  private readonly slots: Slot[] = [];
  private template: Group | undefined;

  constructor(private readonly kindId: HostileKindId) {
    this.group.name = `models:${kindId}`;
  }

  attachModel(template: Group): void {
    this.template = template;
    for (let index = 0; index < MAX_ACTIVE_ENEMIES; index += 1) {
      const anchor = new Group();
      const instance = createModelInstance(template);
      anchor.add(instance.root);
      anchor.visible = false;
      this.slots.push({ anchor, ...instance });
      this.group.add(anchor);
    }
  }

  update(
    world: Readonly<WorldSnapshot>,
    alpha: number,
    nowMs: number,
  ): number {
    if (!this.template) return -1;
    const kindIndex = world.hostileKinds.indexOf(this.kindId);
    const { enemies } = world;
    let used = 0;
    for (let index = 0; index < enemies.count; index += 1) {
      if (enemies.kindIndex[index] !== kindIndex) continue;
      const slot = this.slots[used];
      if (!slot) break;
      this.pose(slot, enemies, index, alpha, nowMs);
      used += 1;
    }
    for (let free = used; free < this.slots.length; free += 1) {
      this.slots[free]!.anchor.visible = false;
    }
    return kindIndex;
  }

  dispose(): void {
    for (const slot of this.slots) disposeMaterials(slot.materials);
    this.slots.length = 0;
    this.group.clear();
    if (this.template) disposeModel(this.template);
    this.template = undefined;
  }

  private pose(
    slot: Slot,
    enemies: EnemyBuffer,
    index: number,
    alpha: number,
    nowMs: number,
  ): void {
    const flags = enemies.flags[index]!;
    const stunned = (flags & ENTITY_FLAGS.stunned) !== 0;
    const deltaX = enemies.x[index]! - enemies.previousX[index]!;
    const deltaZ = enemies.z[index]! - enemies.previousZ[index]!;
    const moving =
      !stunned && Math.hypot(deltaX, deltaZ) > MOVING_THRESHOLD_SU;
    const phase = enemies.uid[index]! * PHASE_PER_UID;
    const bob = stunned
      ? 0
      : Math.abs(Math.sin(nowMs * (moving ? 0.012 : 0.003) + phase)) *
        (moving ? BOB_HEIGHT : IDLE_BOB_HEIGHT);
    const { anchor } = slot;
    anchor.visible = true;
    anchor.position.set(
      suToWorldUnits(
        interpolate(enemies.previousX[index]!, enemies.x[index]!, alpha),
      ),
      bob,
      suToWorldUnits(
        interpolate(enemies.previousZ[index]!, enemies.z[index]!, alpha),
      ),
    );
    anchor.rotation.y = yawFromFacing(enemies.facingRadians[index]!);
    anchor.scale.setScalar(enemies.radius[index]! / BASE_RADIUS_SU);
    let lean = moving ? MOVE_LEAN_RADIANS : 0;
    if (flags & ENTITY_FLAGS.windup) lean = -WINDUP_TILT_RADIANS;
    const flinch = flags & ENTITY_FLAGS.recentlyHit ? HIT_TILT_RADIANS : 0;
    slot.root.rotation.set(flinch, 0, -lean);
    setEmissive(slot.materials, emissiveFor(flags, this.flashing));
  }
}
