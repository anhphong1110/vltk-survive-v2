import { Group } from "three";
import type { IUniform, Object3D } from "three";
import type { WorldSnapshot } from "../contracts/index.ts";
import { EnemyModelPool } from "./scene/enemyModelPool.ts";
import { BurstBatch } from "./instancing/burstBatch.ts";
import { EnemyBatch } from "./instancing/enemyBatch.ts";
import { GroundMarkerBatch } from "./instancing/groundMarkerBatch.ts";
import type { InstanceBatch } from "./instancing/instanceBatch.ts";
import { LinkBatch } from "./instancing/linkBatch.ts";
import { PickupBatch } from "./instancing/pickupBatch.ts";
import { ProjectileBatch } from "./instancing/projectileBatch.ts";
import { BlobShadowBatch } from "./instancing/shadowBatch.ts";
import { StatusMarkerBatch } from "./instancing/statusMarkerBatch.ts";

// Every shader frequency is an integer, so wrapping at this period is seamless.
export const ANIMATION_PERIOD_SECONDS = Math.PI * 200;

export class InstancedMobs {
  readonly group = new Group();
  readonly time: IUniform<number> = { value: 0 };
  private readonly flashing: IUniform<number> = { value: 1 };
  readonly enemies = new EnemyBatch(this.time, this.flashing);
  readonly projectiles = new ProjectileBatch();
  readonly shadows = new BlobShadowBatch();
  readonly playerFields = new GroundMarkerBatch("player");
  readonly groundMarkers = new GroundMarkerBatch("hostile");
  readonly pickups = new PickupBatch();
  readonly bursts = new BurstBatch();
  readonly links = new LinkBatch();
  readonly statusMarkers = new StatusMarkerBatch();
  readonly crossbowmen = new EnemyModelPool("enemy:noTruc");
  readonly batches: readonly InstanceBatch[] = [
    this.playerFields.batch,
    this.groundMarkers.batch,
    this.shadows.batch,
    this.enemies.batch,
    this.projectiles.batch,
    this.pickups.batch,
    ...this.pickups.markers,
    this.bursts.batch,
    this.links.batch,
    this.statusMarkers.batch,
  ];

  constructor() {
    this.group.name = "instancedMobs";
    for (const batch of this.batches) this.group.add(batch.mesh);
    this.group.add(this.crossbowmen.group);
  }

  setReducedMotion(reducedMotion: boolean): void {
    this.flashing.value = reducedMotion ? 0 : 1;
    this.bursts.reducedMotion = reducedMotion;
    this.links.reducedMotion = reducedMotion;
    this.pickups.reducedMotion = reducedMotion;
    this.crossbowmen.flashing = !reducedMotion;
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
    const modelledKind = this.crossbowmen.update(world, alpha, nowMs);
    this.enemies.update(world.enemies, alpha, this.shadows, modelledKind);
    this.shadows.commit();
    this.projectiles.update(world.projectiles, alpha);
    this.playerFields.update(world.telegraphs, world.fields);
    this.groundMarkers.update(world.telegraphs, world.fields);
    this.pickups.update(world.pickups, this.time.value);
    this.bursts.update(nowMs, world.enemies);
    this.links.update(nowMs, world.enemies, alpha);
    this.statusMarkers.update(world.enemies, alpha);
  }

  countActiveInstances(): number {
    let total = 0;
    for (const batch of this.batches) total += batch.mesh.count;
    return total;
  }

  dispose(): void {
    for (const batch of this.batches) batch.dispose();
    this.crossbowmen.dispose();
    this.group.clear();
  }
}
