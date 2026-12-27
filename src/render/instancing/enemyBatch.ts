import type { IUniform } from "three";
import {
  ENTITY_FLAGS,
  MAX_ACTIVE_ENEMIES,
  suToWorldUnits,
} from "../../contracts/index.ts";
import type { EnemyBuffer } from "../../contracts/index.ts";
import { interpolate, yawFromFacing } from "../math.ts";
import { createFigureGeometry } from "../scene/placeholderGeometry.ts";
import {
  createMobMaterial,
  MOB_MOTION_ATTRIBUTE,
  MOB_STATUS_ATTRIBUTE,
} from "../shaders/mobAnimation.ts";
import { InstanceBatch } from "./instanceBatch.ts";
import { createElementPalette } from "./palette.ts";
import type { BlobShadowBatch } from "./shadowBatch.ts";

const PHASE_PER_UID = 2.399963;
const MOVING_THRESHOLD_SU = 0.01;

export class EnemyBatch {
  readonly batch: InstanceBatch;
  private readonly motion: Float32Array;
  private readonly status: Float32Array;
  private readonly palette = createElementPalette();

  constructor(time: IUniform<number>, flashing: IUniform<number>) {
    this.batch = new InstanceBatch({
      name: "enemies",
      geometry: createFigureGeometry(),
      material: createMobMaterial(time, flashing),
      capacity: MAX_ACTIVE_ENEMIES,
      tinted: true,
    });
    this.motion = this.batch.addAttribute(MOB_MOTION_ATTRIBUTE, 4);
    this.status = this.batch.addAttribute(MOB_STATUS_ATTRIBUTE, 2);
  }

  update(
    enemies: EnemyBuffer,
    alpha: number,
    shadows: BlobShadowBatch,
    modelledKindIndex = -1,
  ): void {
    const count = Math.min(enemies.count, this.batch.capacity);
    for (let index = 0; index < count; index += 1) {
      const x = suToWorldUnits(
        interpolate(enemies.previousX[index]!, enemies.x[index]!, alpha),
      );
      const z = suToWorldUnits(
        interpolate(enemies.previousZ[index]!, enemies.z[index]!, alpha),
      );
      const size = suToWorldUnits(enemies.radius[index]!);
      this.batch.position.set(x, 0, z);
      this.batch.scale.setScalar(size);
      this.batch.yaw = yawFromFacing(enemies.facingRadians[index]!);
      shadows.addUnder(this.batch.position, this.batch.scale);
      if (enemies.kindIndex[index] === modelledKindIndex) {
        this.batch.scale.setScalar(0);
      }
      this.batch.write(index);
      this.batch.tint(index, this.palette, enemies.elementIndex[index]!);
      this.writeAnimation(enemies, index);
    }
    this.batch.commit(count);
  }

  private writeAnimation(enemies: EnemyBuffer, index: number): void {
    const flags = enemies.flags[index]!;
    const deltaX = enemies.x[index]! - enemies.previousX[index]!;
    const deltaZ = enemies.z[index]! - enemies.previousZ[index]!;
    const moving =
      (flags & ENTITY_FLAGS.stunned) === 0 &&
      deltaX * deltaX + deltaZ * deltaZ >
        MOVING_THRESHOLD_SU * MOVING_THRESHOLD_SU;
    const motion = index * 4;
    this.motion[motion] = (enemies.uid[index]! * PHASE_PER_UID) % (Math.PI * 2);
    this.motion[motion + 1] = moving ? 1 : 0;
    this.motion[motion + 2] = flags & ENTITY_FLAGS.windup ? 1 : 0;
    this.motion[motion + 3] = flags & ENTITY_FLAGS.recentlyHit ? 1 : 0;
    this.status[index * 2] = flags;
    this.status[index * 2 + 1] = enemies.hpRatio[index]!;
  }
}
