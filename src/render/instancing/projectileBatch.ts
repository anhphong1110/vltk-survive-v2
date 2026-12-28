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
  PROJECTILE_HOSTILE_ATTRIBUTE,
  PROJECTILE_OUTLINE_ATTRIBUTE,
} from "../shaders/projectileOutline.ts";
import { InstanceBatch } from "./instanceBatch.ts";
import { allegiancePaletteIndex, createProjectilePalette } from "./palette.ts";
import type { BlobShadowBatch } from "./shadowBatch.ts";

const FLIGHT_HEIGHT = 0.5;
const HOSTILE_FLIGHT_HEIGHT = 0.6;
const ABOVE_SPRITES_ORDER = 5;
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
  private readonly hostiles = this.batch.addAttribute(
    PROJECTILE_HOSTILE_ATTRIBUTE,
    1,
  );

  constructor() {
    this.batch.mesh.renderOrder = ABOVE_SPRITES_ORDER;
  }

  update(
    projectiles: ProjectileBuffer,
    alpha: number,
    shadows?: BlobShadowBatch,
  ): void {
    const count = Math.min(projectiles.count, this.batch.capacity);
    let drawn = 0;
    for (let index = 0; index < count; index += 1) {
      if (
        projectiles.passive[index] !== 0 &&
        projectiles.radius[index] === 0
      ) {
        continue;
      }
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
      const hostile = projectiles.hostile[index] !== 0;
      this.batch.position.set(
        suToWorldUnits(x),
        hostile ? HOSTILE_FLIGHT_HEIGHT : FLIGHT_HEIGHT,
        suToWorldUnits(z),
      );
      if (hostile) {
        shadows?.addProjectileShadow(suToWorldUnits(x), suToWorldUnits(z));
      }
      this.batch.scale.set(size * STREAK_STRETCH, size, size);
      this.batch.yaw = yawFromFacing(projectiles.facingRadians[index]!);
      this.batch.write(drawn);
      const element = projectiles.elementIndex[index]!;
      this.outlines[drawn] = !hostile && element === FIRE_INDEX ? 1 : 0;
      this.hostiles[drawn] = hostile ? 1 : 0;
      this.batch.tint(
        drawn,
        this.palette,
        allegiancePaletteIndex(element, hostile),
      );
      drawn += 1;
    }
    this.batch.commit(drawn);
  }
}
