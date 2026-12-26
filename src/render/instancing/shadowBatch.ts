import { PlaneGeometry } from "three";
import type { Vector3 } from "three";
import { MAX_ACTIVE_ENEMIES } from "../../contracts/index.ts";
import { createBlobShadowMaterial } from "../shaders/blobShadow.ts";
import { TRANSPARENT_LAYERS } from "../shaders/stencilLayer.ts";
import { InstanceBatch } from "./instanceBatch.ts";

const HERO_SHADOWS = 1;
const SHADOW_HEIGHT = 0.02;
const SHADOW_SPREAD = 2.6;

export class BlobShadowBatch {
  readonly batch = new InstanceBatch({
    name: "blobShadows",
    geometry: new PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
    material: createBlobShadowMaterial(),
    capacity: MAX_ACTIVE_ENEMIES + HERO_SHADOWS,
  });
  private count = 0;

  constructor() {
    this.batch.mesh.renderOrder = TRANSPARENT_LAYERS.blobShadow.renderOrder;
  }

  begin(): void {
    this.count = 0;
  }

  addUnder(position: Vector3, scale: Vector3): void {
    if (this.count >= this.batch.capacity) return;
    const size = scale.z * SHADOW_SPREAD;
    this.batch.position.set(position.x, SHADOW_HEIGHT, position.z);
    this.batch.scale.set(size, 1, size);
    this.batch.write(this.count);
    this.count += 1;
  }

  commit(): void {
    this.batch.commit(this.count);
  }
}
