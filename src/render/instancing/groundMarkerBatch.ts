import { PlaneGeometry } from "three";
import {
  ACTIVE_SKILL_ORDER,
  ELEMENTS,
  MAX_ACTIVE_FIELDS,
  MAX_ACTIVE_TELEGRAPHS,
  suToWorldUnits,
  TELEGRAPH_KINDS,
} from "../../contracts/index.ts";
import type { FieldBuffer, TelegraphBuffer } from "../../contracts/index.ts";
import { clampUnit, yawFromFacing } from "../math.ts";
import {
  createGroundMarkerMaterial,
  MARKER_CORE_ATTRIBUTE,
  MARKER_EDGE_ATTRIBUTE,
  MARKER_EXTENT_ATTRIBUTE,
  MARKER_STATE_ATTRIBUTE,
  type MarkerAllegiance,
} from "../shaders/groundMarker.ts";
import { TRANSPARENT_LAYERS } from "../shaders/stencilLayer.ts";
import {
  HOSTILE_HEX,
  hexValue,
  INK_HEX,
  paletteIndexOf,
} from "../vfx/elementPalettes.ts";
import { SKILL_VFX_SPECS } from "../vfx/skillVfxCatalog.ts";
import { InstanceBatch } from "./instanceBatch.ts";
import {
  allegiancePaletteIndex,
  createAllegiancePalette,
  createPalette,
  createSkinPalette,
} from "./palette.ts";

const MARKER_HEIGHT = 0.01;
const CIRCLE = TELEGRAPH_KINDS.indexOf("circle");
const RING = TELEGRAPH_KINDS.indexOf("ring");
const LINE = TELEGRAPH_KINDS.indexOf("line");

const MARKER_BATCHES = {
  hostile: {
    name: "groundMarkers",
    layer: "groundMarker",
    capacity: MAX_ACTIVE_TELEGRAPHS + MAX_ACTIVE_FIELDS,
  },
  player: {
    name: "playerFields",
    layer: "playerField",
    capacity: MAX_ACTIVE_FIELDS,
  },
} as const;

function borderPalette(
  allegiance: MarkerAllegiance,
  tone: "edge" | "core",
): Float32Array {
  if (allegiance === "player") return createSkinPalette(tone);
  const hex = hexValue(tone === "edge" ? INK_HEX : HOSTILE_HEX);
  return createPalette(Array<number>(ELEMENTS.length).fill(hex));
}

function fieldPaletteIndex(fields: FieldBuffer, index: number): number {
  const skillId = ACTIVE_SKILL_ORDER[fields.skillCode[index]! - 1];
  const palette = skillId && SKILL_VFX_SPECS[skillId].palette;
  return palette ? paletteIndexOf(palette) : fields.elementIndex[index]!;
}

export class GroundMarkerBatch {
  readonly batch: InstanceBatch;
  private readonly extents: Float32Array;
  private readonly states: Float32Array;
  private readonly edges: Float32Array;
  private readonly cores: Float32Array;
  private readonly palette: Float32Array;
  private readonly edgePalette: Float32Array;
  private readonly corePalette: Float32Array;
  private readonly telegraphOrder = new Uint8Array(MAX_ACTIVE_TELEGRAPHS);
  private count = 0;

  constructor(readonly allegiance: MarkerAllegiance) {
    const { name, layer, capacity } = MARKER_BATCHES[allegiance];
    this.batch = new InstanceBatch({
      name,
      geometry: new PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
      material: createGroundMarkerMaterial(allegiance),
      capacity,
      tinted: true,
    });
    this.batch.mesh.renderOrder = TRANSPARENT_LAYERS[layer].renderOrder;
    this.extents = this.batch.addAttribute(MARKER_EXTENT_ATTRIBUTE, 4);
    this.states = this.batch.addAttribute(MARKER_STATE_ATTRIBUTE, 3);
    this.edges = this.batch.addAttribute(MARKER_EDGE_ATTRIBUTE, 3);
    this.cores = this.batch.addAttribute(MARKER_CORE_ATTRIBUTE, 3);
    this.palette =
      allegiance === "player"
        ? createSkinPalette()
        : createAllegiancePalette();
    this.edgePalette = borderPalette(allegiance, "edge");
    this.corePalette = borderPalette(allegiance, "core");
  }

  update(telegraphs: TelegraphBuffer, fields: FieldBuffer): void {
    this.count = 0;
    const hostile = this.allegiance === "hostile";
    if (hostile) this.addTelegraphsByProgress(telegraphs);
    this.addFields(fields, hostile);
    this.batch.commit(this.count);
  }

  private addTelegraphsByProgress(telegraphs: TelegraphBuffer): void {
    const count = Math.min(telegraphs.count, MAX_ACTIVE_TELEGRAPHS);
    this.orderByDescendingProgress(telegraphs.progress, count);
    for (let rank = 0; rank < count; rank += 1) {
      this.addTelegraph(telegraphs, this.telegraphOrder[rank]!);
    }
  }

  private orderByDescendingProgress(
    progress: Float32Array,
    count: number,
  ): void {
    const order = this.telegraphOrder;
    for (let index = 0; index < count; index += 1) {
      let rank = index;
      while (rank > 0 && progress[order[rank - 1]!]! < progress[index]!) {
        order[rank] = order[rank - 1]!;
        rank -= 1;
      }
      order[rank] = index;
    }
  }

  private addTelegraph(telegraphs: TelegraphBuffer, index: number): void {
    const shape = telegraphs.shapeIndex[index]!;
    const facing = telegraphs.facingRadians[index]!;
    const extentA = suToWorldUnits(telegraphs.extentA[index]!);
    let centreOffset = 0;
    let halfX = extentA;
    let halfZ = extentA;
    let paramB = 0;

    if (shape === RING) {
      paramB = suToWorldUnits(telegraphs.extentB[index]!);
      halfX = halfZ = paramB;
    } else if (shape === LINE) {
      halfX = centreOffset = extentA / 2;
      halfZ = suToWorldUnits(telegraphs.extentB[index]!);
    } else if (shape !== CIRCLE) {
      paramB = telegraphs.extentB[index]!;
    }

    this.batch.position.set(
      suToWorldUnits(telegraphs.x[index]!) + Math.cos(facing) * centreOffset,
      MARKER_HEIGHT,
      suToWorldUnits(telegraphs.z[index]!) + Math.sin(facing) * centreOffset,
    );
    this.batch.yaw = yawFromFacing(facing);
    this.batch.scale.set(halfX * 2, 1, halfZ * 2);
    this.batch.write(this.count);
    this.writeExtent(halfX, halfZ, extentA, paramB);
    this.writeState(shape, clampUnit(telegraphs.progress[index]!), false);
    this.writeTint(telegraphs.elementIndex[index]!, true);
    this.count += 1;
  }

  private addFields(fields: FieldBuffer, hostile: boolean): void {
    const count = Math.min(fields.count, MAX_ACTIVE_FIELDS);
    for (let index = 0; index < count; index += 1) {
      if ((fields.hostile[index] !== 0) === hostile) {
        this.addField(fields, index);
      }
    }
  }

  private addField(fields: FieldBuffer, index: number): void {
    const radius = suToWorldUnits(fields.radius[index]!);
    this.batch.position.set(
      suToWorldUnits(fields.x[index]!),
      MARKER_HEIGHT,
      suToWorldUnits(fields.z[index]!),
    );
    this.batch.yaw = 0;
    this.batch.scale.set(radius * 2, 1, radius * 2);
    this.batch.write(this.count);
    this.writeExtent(radius, radius, radius, 0);
    this.writeState(CIRCLE, clampUnit(fields.remainingRatio[index]!), true);
    this.writeTint(
      fieldPaletteIndex(fields, index),
      fields.hostile[index] !== 0,
    );
    this.count += 1;
  }

  private writeExtent(
    halfX: number,
    halfZ: number,
    paramA: number,
    paramB: number,
  ): void {
    const offset = this.count * 4;
    this.extents[offset] = halfX;
    this.extents[offset + 1] = halfZ;
    this.extents[offset + 2] = paramA;
    this.extents[offset + 3] = paramB;
  }

  private writeState(shape: number, progress: number, isField: boolean): void {
    const offset = this.count * 3;
    this.states[offset] = shape;
    this.states[offset + 1] = progress;
    this.states[offset + 2] = isField ? 1 : 0;
  }

  private writeTint(elementIndex: number, hostile: boolean): void {
    this.batch.tint(
      this.count,
      this.palette,
      allegiancePaletteIndex(elementIndex, hostile),
    );
    this.writeBorder(this.edges, this.edgePalette, elementIndex);
    this.writeBorder(this.cores, this.corePalette, elementIndex);
  }

  private writeBorder(
    target: Float32Array,
    palette: Float32Array,
    elementIndex: number,
  ): void {
    const from = elementIndex * 3;
    const offset = this.count * 3;
    target[offset] = palette[from]!;
    target[offset + 1] = palette[from + 1]!;
    target[offset + 2] = palette[from + 2]!;
  }
}
