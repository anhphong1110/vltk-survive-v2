import { MeshBasicMaterial, OctahedronGeometry } from "three";
import {
  MAX_ACTIVE_PICKUPS,
  PICKUP_KINDS,
  suToWorldUnits,
} from "../../contracts/index.ts";
import type { PickupBuffer, PickupKind } from "../../contracts/index.ts";
import { InstanceBatch } from "./instanceBatch.ts";
import { createPalette } from "./palette.ts";

const PICKUP_HEX: Readonly<Record<PickupKind, number>> = {
  xp: 0x4de3c1,
  gold: 0xffcf3f,
};
const PICKUP_SIZE = 0.16;
const HOVER_HEIGHT = 0.28;
const HOVER_AMPLITUDE = 0.07;

export class PickupBatch {
  readonly batch = new InstanceBatch({
    name: "pickups",
    geometry: new OctahedronGeometry(1),
    material: new MeshBasicMaterial(),
    capacity: MAX_ACTIVE_PICKUPS,
    tinted: true,
  });
  private readonly palette = createPalette(
    PICKUP_KINDS.map((kind) => PICKUP_HEX[kind]),
  );

  update(pickups: PickupBuffer, timeSeconds: number): void {
    const count = Math.min(pickups.count, this.batch.capacity);
    for (let index = 0; index < count; index += 1) {
      const phase = pickups.uid[index]!;
      this.batch.position.set(
        suToWorldUnits(pickups.x[index]!),
        HOVER_HEIGHT + Math.sin(timeSeconds * 4 + phase) * HOVER_AMPLITUDE,
        suToWorldUnits(pickups.z[index]!),
      );
      this.batch.scale.setScalar(PICKUP_SIZE);
      this.batch.yaw = timeSeconds * 2 + phase;
      this.batch.write(index);
      this.batch.tint(index, this.palette, pickups.pickupKindIndex[index]!);
    }
    this.batch.commit(count);
  }
}
