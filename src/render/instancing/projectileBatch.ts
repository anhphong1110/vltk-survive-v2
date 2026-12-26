import {
  ELEMENTS,
  MAX_ACTIVE_PROJECTILES,
  suToWorldUnits,
} from "../../contracts/index.ts";
import type { ProjectileBuffer } from "../../contracts/index.ts";
import { interpolate, yawFromFacing } from "../math.ts";
import {
  createOutlinedOctahedron,
  createProjectileMaterial,
  PROJECTILE_OUTLINE_ATTRIBUTE,
} from "../shaders/projectileOutline.ts";
import { InstanceBatch } from "./instanceBatch.ts";
import { allegiancePaletteIndex, createProjectilePalette } from "./palette.ts";

const FLIGHT_HEIGHT = 0.5;
const MIN_WORLD_RADIUS = 0.1;
const STREAK_STRETCH = 1.8;
const FIRE_INDEX = ELEMENTS.indexOf("hoa");

export class ProjectileBatch {
  readonly batch = new InstanceBatch({
    name: "projectiles",
    geometry: createOutlinedOctahedron(),
    material: createProjectileMaterial(),
    capacity: MAX_ACTIVE_PROJECTILES,
    tinted: true,
  });
  private readonly palette = createProjectilePalette();
  private readonly outlines = this.batch.addAttribute(
    PROJECTILE_OUTLINE_ATTRIBUTE,
    1,
  );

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
      const element = projectiles.elementIndex[index]!;
      const hostile = projectiles.hostile[index] !== 0;
      this.outlines[index] = !hostile && element === FIRE_INDEX ? 1 : 0;
      this.batch.tint(
        index,
        this.palette,
        allegiancePaletteIndex(element, hostile),
      );
    }
    this.batch.commit(count);
  }
}
