import { MeshBasicMaterial, OctahedronGeometry } from "three";
import {
  MAX_ACTIVE_PROJECTILES,
  suToWorldUnits,
} from "../../contracts/index.ts";
import type { ProjectileBuffer } from "../../contracts/index.ts";
import { interpolate, yawFromFacing } from "../math.ts";
import { InstanceBatch } from "./instanceBatch.ts";
import { allegiancePaletteIndex, createAllegiancePalette } from "./palette.ts";

const FLIGHT_HEIGHT = 0.5;
const MIN_WORLD_RADIUS = 0.1;
const STREAK_STRETCH = 1.8;

export class ProjectileBatch {
  readonly batch = new InstanceBatch({
    name: "projectiles",
    geometry: new OctahedronGeometry(1),
    material: new MeshBasicMaterial(),
    capacity: MAX_ACTIVE_PROJECTILES,
    tinted: true,
  });
  private readonly palette = createAllegiancePalette();

  update(projectiles: ProjectileBuffer, alpha: number): void {
    const count = Math.min(projectiles.count, this.batch.capacity);
    for (let index = 0; index < count; index += 1) {
      const x = interpolate(
        projectiles.previousX[index]!,
        projectiles.x[index]!,
        alpha,
      );
      const z = interpolate(
        projectiles.previousZ[index]!,
        projectiles.z[index]!,
        alpha,
      );
      const size = Math.max(
        suToWorldUnits(projectiles.radius[index]!),
        MIN_WORLD_RADIUS,
      );
      this.batch.position.set(
        suToWorldUnits(x),
        FLIGHT_HEIGHT,
        suToWorldUnits(z),
      );
      this.batch.scale.set(size * STREAK_STRETCH, size, size);
      this.batch.yaw = yawFromFacing(projectiles.facingRadians[index]!);
      this.batch.write(index);
      this.batch.tint(
        index,
        this.palette,
        allegiancePaletteIndex(
          projectiles.elementIndex[index]!,
          projectiles.hostile[index] !== 0,
        ),
      );
    }
    this.batch.commit(count);
  }
}
