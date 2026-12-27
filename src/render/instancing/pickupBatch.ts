import { MeshBasicMaterial, OctahedronGeometry } from "three";
import {
  GEAR_RARITIES,
  MAX_ACTIVE_PICKUPS,
  PICKUP_KINDS,
  suToWorldUnits,
} from "../../contracts/index.ts";
import type { PickupBuffer } from "../../contracts/index.ts";
import { InstanceBatch } from "./instanceBatch.ts";
import { createPalette } from "./palette.ts";
import {
  createPickupMarkerBatches,
  GOLD_HEX,
  RARITY_HEX,
  XP_HEX,
} from "./pickupMarkers.ts";

const PICKUP_SIZE = 0.16;
const HOVER_HEIGHT = 0.28;
const HOVER_AMPLITUDE = 0.07;
const FLOOR_MARKER_HEIGHT = 0.005;
const GEAR_KIND_INDEX = PICKUP_KINDS.indexOf("gear");

function styleIndexOf(pickups: PickupBuffer, index: number): number {
  const kind = pickups.pickupKindIndex[index]!;
  return kind === GEAR_KIND_INDEX ? kind + pickups.rarityIndex[index]! : kind;
}

export class PickupBatch {
  readonly batch = new InstanceBatch({
    name: "pickups",
    geometry: new OctahedronGeometry(1),
    material: new MeshBasicMaterial(),
    capacity: MAX_ACTIVE_PICKUPS,
    tinted: true,
  });
  readonly markers: readonly InstanceBatch[] = createPickupMarkerBatches();
  reducedMotion = false;
  private readonly markerCounts = new Uint16Array(this.markers.length);
  private readonly palette = createPalette([
    XP_HEX,
    GOLD_HEX,
    ...GEAR_RARITIES.map((rarity) => RARITY_HEX[rarity]),
  ]);

  update(pickups: PickupBuffer, timeSeconds: number): void {
    const count = Math.min(pickups.count, this.batch.capacity);
    const motionSeconds = this.reducedMotion ? 0 : timeSeconds;
    this.markerCounts.fill(0);
    for (let index = 0; index < count; index += 1) {
      this.writeGem(pickups, index, motionSeconds);
      this.writeMarker(pickups, index);
    }
    this.batch.commit(count);
    for (let style = 0; style < this.markers.length; style += 1) {
      this.markers[style]!.commit(this.markerCounts[style]!);
    }
  }

  private writeGem(
    pickups: PickupBuffer,
    index: number,
    seconds: number,
  ): void {
    const phase = pickups.uid[index]!;
    const hover = this.reducedMotion
      ? 0
      : Math.sin(seconds * 4 + phase) * HOVER_AMPLITUDE;
    this.batch.position.set(
      suToWorldUnits(pickups.x[index]!),
      HOVER_HEIGHT + hover,
      suToWorldUnits(pickups.z[index]!),
    );
    this.batch.scale.setScalar(PICKUP_SIZE);
    this.batch.yaw = seconds * 2 + phase;
    this.batch.write(index);
    this.batch.tint(index, this.palette, styleIndexOf(pickups, index));
  }

  private writeMarker(pickups: PickupBuffer, index: number): void {
    const style = styleIndexOf(pickups, index);
    const marker = this.markers[style]!;
    const slot = this.markerCounts[style]!;
    marker.position.set(
      suToWorldUnits(pickups.x[index]!),
      FLOOR_MARKER_HEIGHT,
      suToWorldUnits(pickups.z[index]!),
    );
    marker.write(slot);
    this.markerCounts[style] = slot + 1;
  }
}
