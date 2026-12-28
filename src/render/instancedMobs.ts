import { Group, Vector3 } from "three";
import type { IUniform, Object3D } from "three";
import { suToWorldUnits } from "../contracts/index.ts";
import type { WorldSnapshot } from "../contracts/index.ts";
import { HERO_RADIUS_SU } from "../sim/systems/heroSystem.ts";
import { BurstBatch } from "./instancing/burstBatch.ts";
import { EnemyBatch } from "./instancing/enemyBatch.ts";
import { GroundMarkerBatch } from "./instancing/groundMarkerBatch.ts";
import type { InstanceBatch } from "./instancing/instanceBatch.ts";
import { LinkBatch } from "./instancing/linkBatch.ts";
import { PickupBatch } from "./instancing/pickupBatch.ts";
import { ProjectileBatch } from "./instancing/projectileBatch.ts";
import { BlobShadowBatch, RING_STYLE } from "./instancing/shadowBatch.ts";
import { StatusMarkerBatch } from "./instancing/statusMarkerBatch.ts";
import { VfxFlipbookBatch } from "./instancing/vfxFlipbookBatch.ts";

// Every shader frequency is an integer, so wrapping at this period is seamless.
export const ANIMATION_PERIOD_SECONDS = Math.PI * 200;

export const HERO_RING_RADIUS = suToWorldUnits(HERO_RADIUS_SU);

export class InstancedMobs {
  readonly group = new Group();
  readonly time: IUniform<number> = { value: 0 };
  private readonly flashing: IUniform<number> = { value: 1 };
  private readonly heroRing = new Vector3().setScalar(HERO_RING_RADIUS);
  readonly enemies: EnemyBatch;
  readonly projectiles = new ProjectileBatch();
  readonly shadows = new BlobShadowBatch();
  readonly playerFields = new GroundMarkerBatch("player");
  readonly telegraphOutlines = new GroundMarkerBatch("hostileOutline");
  readonly groundMarkers = new GroundMarkerBatch("hostile");
  readonly pickups = new PickupBatch();
  readonly bursts = new BurstBatch();
  readonly links = new LinkBatch();
  readonly statusMarkers = new StatusMarkerBatch();
  readonly flipbooks = new VfxFlipbookBatch();
  readonly batches: readonly InstanceBatch[];

  constructor(
    private readonly heroPosition: IUniform<Vector3> = { value: new Vector3() },
  ) {
    this.enemies = new EnemyBatch(this.time, this.flashing, heroPosition);
    this.batches = [
      this.playerFields.batch,
      this.groundMarkers.batch,
      this.shadows.batch,
      this.enemies.batch,
      this.projectiles.batch,
      this.pickups.batch,
      ...this.pickups.markers,
      this.bursts.batch,
      this.links.batch,
      this.links.tethers,
      this.statusMarkers.batch,
      this.telegraphOutlines.batch,
      this.flipbooks.batch,
    ];
    this.group.name = "instancedMobs";
    for (const batch of this.batches) this.group.add(batch.mesh);
  }

  setReducedMotion(reducedMotion: boolean): void {
    this.flashing.value = reducedMotion ? 0 : 1;
    this.bursts.reducedMotion = reducedMotion;
    this.links.reducedMotion = reducedMotion;
    this.pickups.reducedMotion = reducedMotion;
    this.flipbooks.reducedMotion = reducedMotion;
  }

  update(
    world: Readonly<WorldSnapshot>,
    alpha: number,
    nowMs: number,
    hero: Object3D,
  ): void {
    this.time.value = (nowMs / 1000) % ANIMATION_PERIOD_SECONDS;
    this.heroPosition.value.copy(hero.position);
    this.shadows.begin();
    this.projectiles.update(world.projectiles, alpha, this.shadows);
    this.shadows.addUnder(hero.position, this.heroRing, RING_STYLE.hero);
    this.enemies.update(
      world.enemies,
      world.hostileKinds,
      alpha,
      this.shadows,
    );
    this.shadows.commit();
    this.playerFields.update(world.telegraphs, world.fields);
    this.groundMarkers.update(world.telegraphs, world.fields);
    this.telegraphOutlines.update(world.telegraphs, world.fields);
    this.pickups.update(world.pickups, this.time.value);
    this.bursts.update(nowMs, world.enemies);
    this.links.update(nowMs, world.enemies, alpha);
    this.statusMarkers.update(world.enemies, alpha, this.enemies.spriteSizes);
    this.flipbooks.update(nowMs);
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
