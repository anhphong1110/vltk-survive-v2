import { Group } from "three";
import type { IUniform, Object3D } from "three";
import type { WorldSnapshot } from "../contracts/index.ts";
import { BurstBatch } from "./instancing/burstBatch.ts";
import { EnemyBatch } from "./instancing/enemyBatch.ts";
import { GroundMarkerBatch } from "./instancing/groundMarkerBatch.ts";
import type { InstanceBatch } from "./instancing/instanceBatch.ts";
import { PickupBatch } from "./instancing/pickupBatch.ts";
import { ProjectileBatch } from "./instancing/projectileBatch.ts";
import { BlobShadowBatch } from "./instancing/shadowBatch.ts";

// Every shader frequency is an integer, so wrapping at this period is seamless.
export const ANIMATION_PERIOD_SECONDS = Math.PI * 200;

export class InstancedMobs {
  readonly group = new Group();
  readonly time: IUniform<number> = { value: 0 };
  readonly enemies = new EnemyBatch(this.time);
  readonly projectiles = new ProjectileBatch();
  readonly shadows = new BlobShadowBatch();
  readonly groundMarkers = new GroundMarkerBatch();
  readonly pickups = new PickupBatch();
  readonly bursts = new BurstBatch();
  readonly batches: readonly InstanceBatch[] = [
    this.groundMarkers.batch,
    this.shadows.batch,
    this.enemies.batch,
    this.projectiles.batch,
    this.pickups.batch,
    this.bursts.batch,
  ];

  constructor() {
    this.group.name = "instancedMobs";
    for (const batch of this.batches) this.group.add(batch.mesh);
  }

  update(
    world: Readonly<WorldSnapshot>,
    alpha: number,
    nowMs: number,
    hero: Object3D,
  ): void {
    this.time.value = (nowMs / 1000) % ANIMATION_PERIOD_SECONDS;
    this.shadows.begin();
    this.shadows.addUnder(hero.position, hero.scale);
    this.enemies.update(world.enemies, alpha, this.shadows);
    this.shadows.commit();
    this.projectiles.update(world.projectiles, alpha);
    this.groundMarkers.update(world.telegraphs, world.fields);
    this.pickups.update(world.pickups, this.time.value);
    this.bursts.update(nowMs);
  }

  countActiveInstances(): number {
    let total = 0;
    for (const batch of this.batches) total += batch.mesh.count;
    return total;
  }

  dispose(): void {
    for (const batch of this.batches) batch.dispose();
    this.group.clear();
  }
}
