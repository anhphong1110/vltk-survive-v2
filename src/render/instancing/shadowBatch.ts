import { PlaneGeometry } from "three";
import type { Vector3 } from "three";
import {
  MAX_ACTIVE_ENEMIES,
  MAX_ACTIVE_PROJECTILES,
} from "../../contracts/index.ts";
import {
  createBlobShadowMaterial,
  RING_STYLE_ATTRIBUTE,
  SHADOW_SPREAD,
} from "../shaders/blobShadow.ts";
import { TRANSPARENT_LAYERS } from "../shaders/stencilLayer.ts";
import { InstanceBatch } from "./instanceBatch.ts";

export const RING_STYLE = {
  none: 0,
  hero: 1,
  elite: 2,
  boss: 3,
} as const;

const HERO_SHADOWS = 1;
const SHADOW_HEIGHT = 0.02;
const PROJECTILE_DOT_SIZE = 0.34;

export class BlobShadowBatch {
  readonly batch = new InstanceBatch({
    name: "blobShadows",
    geometry: new PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
    material: createBlobShadowMaterial(),
    capacity: MAX_ACTIVE_ENEMIES + HERO_SHADOWS + MAX_ACTIVE_PROJECTILES,
  });
  private readonly ringStyles = this.batch.addAttribute(
    RING_STYLE_ATTRIBUTE,
    1,
  );
  private count = 0;

  constructor() {
    this.batch.mesh.renderOrder = TRANSPARENT_LAYERS.blobShadow.renderOrder;
  }

  begin(): void {
    this.count = 0;
  }

  addUnder(
    position: Vector3,
    scale: Vector3,
    ringStyle: number = RING_STYLE.none,
  ): void {
    this.add(position.x, position.z, scale.z * SHADOW_SPREAD, ringStyle);
  }

  addProjectileShadow(x: number, z: number): void {
    this.add(x, z, PROJECTILE_DOT_SIZE, RING_STYLE.none);
  }

  commit(): void {
    this.batch.commit(this.count);
  }

  private add(x: number, z: number, size: number, ringStyle: number): void {
    if (this.count >= this.batch.capacity) return;
    this.batch.position.set(x, SHADOW_HEIGHT, z);
    this.batch.scale.set(size, 1, size);
    this.batch.yaw = 0;
    this.batch.write(this.count);
    this.ringStyles[this.count] = ringStyle;
    this.count += 1;
  }
}
