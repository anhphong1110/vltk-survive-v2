import { MeshBasicMaterial, OctahedronGeometry } from "three";
import {
  MAX_ACTIVE_PICKUPS,
  PICKUP_KINDS,
  suToWorldUnits,
} from "../../contracts/index.ts";
import type { PickupBuffer, PickupKind } from "../../contracts/index.ts";
import { hexValue, INK_HEX } from "../vfx/elementPalettes.ts";
import { mergeParts, outlinedRingParts } from "./flatShapes.ts";
import { InstanceBatch } from "./instanceBatch.ts";
import { createPalette } from "./palette.ts";

const PICKUP_HEX: Readonly<Record<PickupKind, number>> = {
  xp: 0x4de3c1,
  gold: 0xffcf3f,
};
const PICKUP_SIZE = 0.16;
const HOVER_HEIGHT = 0.28;
const HOVER_AMPLITUDE = 0.07;
const FLOOR_MARKER_HEIGHT = 0.005;

interface MarkerBand {
  readonly inner: number;
  readonly outer: number;
}

interface MarkerShape {
  readonly segments: number;
  readonly thetaStart: number;
  readonly bands: readonly MarkerBand[];
}

const MARKER_SHAPES: Readonly<Record<PickupKind, MarkerShape>> = {
  xp: { segments: 20, thetaStart: 0, bands: [{ inner: 0.2, outer: 0.25 }] },
  gold: {
    segments: 4,
    thetaStart: Math.PI / 4,
    bands: [
      { inner: 0.18, outer: 0.24 },
      { inner: 0.34, outer: 0.42 },
    ],
  },
};

function createMarkerBatch(kind: PickupKind): InstanceBatch {
  const { segments, thetaStart, bands } = MARKER_SHAPES[kind];
  const parts = bands.flatMap((band) =>
    outlinedRingParts({
      ...band,
      outline: 0.04,
      segments,
      thetaStart,
      hex: PICKUP_HEX[kind],
      inkHex: hexValue(INK_HEX),
    }),
  );
  return new InstanceBatch({
    name: `${kind}FloorMarkers`,
    geometry: mergeParts(parts),
    material: new MeshBasicMaterial({ vertexColors: true }),
    capacity: MAX_ACTIVE_PICKUPS,
  });
}

export class PickupBatch {
  readonly batch = new InstanceBatch({
    name: "pickups",
    geometry: new OctahedronGeometry(1),
    material: new MeshBasicMaterial(),
    capacity: MAX_ACTIVE_PICKUPS,
    tinted: true,
  });
  readonly markers: readonly InstanceBatch[] =
    PICKUP_KINDS.map(createMarkerBatch);
  reducedMotion = false;
  private readonly markerCounts = new Uint16Array(PICKUP_KINDS.length);
  private readonly palette = createPalette(
    PICKUP_KINDS.map((kind) => PICKUP_HEX[kind]),
  );

  update(pickups: PickupBuffer, timeSeconds: number): void {
    const count = Math.min(pickups.count, this.batch.capacity);
    const motionSeconds = this.reducedMotion ? 0 : timeSeconds;
    this.markerCounts.fill(0);
    for (let index = 0; index < count; index += 1) {
      this.writeGem(pickups, index, motionSeconds);
      this.writeMarker(pickups, index);
    }
    this.batch.commit(count);
    for (let kind = 0; kind < this.markers.length; kind += 1) {
      this.markers[kind]!.commit(this.markerCounts[kind]!);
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
    this.batch.tint(index, this.palette, pickups.pickupKindIndex[index]!);
  }

  private writeMarker(pickups: PickupBuffer, index: number): void {
    const kind = pickups.pickupKindIndex[index]!;
    const marker = this.markers[kind]!;
    const slot = this.markerCounts[kind]!;
    marker.position.set(
      suToWorldUnits(pickups.x[index]!),
      FLOOR_MARKER_HEIGHT,
      suToWorldUnits(pickups.z[index]!),
    );
    marker.write(slot);
    this.markerCounts[kind] = slot + 1;
  }
}
