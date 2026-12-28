import { PlaneGeometry } from "three";
import { suToWorldUnits } from "../../contracts/index.ts";
import {
  createVfxFlipbookMaterial,
  FLIPBOOK_UV_ATTRIBUTE,
} from "../shaders/vfxFlipbook.ts";
import { TRANSPARENT_LAYERS } from "../shaders/stencilLayer.ts";
import { loadManifest } from "../sprites/assetLoader.ts";
import {
  DEFAULT_FLIPBOOK_SHEETS,
  FLIPBOOK_SHAPES,
  FLIPBOOK_SKILLS,
  flipbookFrameAt,
  flipbookFrameUv,
} from "../vfx/flipbookFrames.ts";
import type { FlipbookSheet, FlipbookSkill } from "../vfx/flipbookFrames.ts";
import { InstanceBatch } from "./instanceBatch.ts";

export const MAX_ACTIVE_FLIPBOOKS = 32;
export const FLIPBOOK_MS = 360;
export const REDUCED_FLIPBOOK_MS = 240;
export const MAX_SEQUENCE_MS = 380;

const STILL_FRAME = 5;
const MIN_SIZE = 1.4;
const MAX_SIZE = 6;

interface FlipbookManifest {
  readonly skills: Partial<Record<FlipbookSkill, FlipbookSheet>>;
}

export class VfxFlipbookBatch {
  readonly batch = new InstanceBatch({
    name: "vfxFlipbooks",
    geometry: new PlaneGeometry(1, 1),
    material: createVfxFlipbookMaterial(),
    capacity: MAX_ACTIVE_FLIPBOOKS,
  });
  reducedMotion = false;
  private readonly uvRects = this.batch.addAttribute(FLIPBOOK_UV_ATTRIBUTE, 4);
  private readonly sheets = FLIPBOOK_SKILLS.map(
    (skill) => DEFAULT_FLIPBOOK_SHEETS[skill],
  );
  private readonly x = new Float32Array(MAX_ACTIVE_FLIPBOOKS);
  private readonly z = new Float32Array(MAX_ACTIVE_FLIPBOOKS);
  private readonly size = new Float32Array(MAX_ACTIVE_FLIPBOOKS);
  private readonly skill = new Uint8Array(MAX_ACTIVE_FLIPBOOKS);
  private readonly startMs = new Float64Array(MAX_ACTIVE_FLIPBOOKS);
  private readonly lifeMs = new Float64Array(MAX_ACTIVE_FLIPBOOKS);
  private cursor = 0;

  constructor() {
    this.batch.mesh.renderOrder = TRANSPARENT_LAYERS.vfxFlipbook.renderOrder;
    loadManifest<FlipbookManifest>(
      "vfx/eteru_tho_flipbook.json",
      ({ skills }) => {
        FLIPBOOK_SKILLS.forEach((skill, index) => {
          this.sheets[index] = skills[skill] ?? this.sheets[index]!;
        });
      },
    );
  }

  spawn(
    skill: FlipbookSkill,
    xSu: number,
    zSu: number,
    radiusSu: number,
    nowMs: number,
    startDelayMs = 0,
  ): void {
    if (this.reducedMotion && startDelayMs > 0) return;
    const slot = this.cursor;
    this.cursor = (slot + 1) % MAX_ACTIVE_FLIPBOOKS;
    this.x[slot] = suToWorldUnits(xSu);
    this.z[slot] = suToWorldUnits(zSu);
    this.size[slot] = Math.min(
      MAX_SIZE,
      Math.max(MIN_SIZE, suToWorldUnits(radiusSu) * 2),
    );
    this.skill[slot] = FLIPBOOK_SKILLS.indexOf(skill);
    this.startMs[slot] = nowMs + startDelayMs;
    this.lifeMs[slot] = this.reducedMotion
      ? REDUCED_FLIPBOOK_MS
      : Math.min(FLIPBOOK_MS, MAX_SEQUENCE_MS - startDelayMs);
  }

  update(nowMs: number): void {
    let count = 0;
    for (let slot = 0; slot < MAX_ACTIVE_FLIPBOOKS; slot += 1) {
      const age = nowMs - this.startMs[slot]!;
      if (age < 0 || age >= this.lifeMs[slot]!) continue;
      this.write(slot, age, count);
      count += 1;
    }
    this.batch.commit(count);
  }

  private write(slot: number, age: number, index: number): void {
    const sheet = this.sheets[this.skill[slot]!]!;
    const size = this.size[slot]!;
    const shape = FLIPBOOK_SHAPES[FLIPBOOK_SKILLS[this.skill[slot]!]!];
    const width = size * shape.width;
    const height = size * shape.height;
    this.batch.position.set(this.x[slot]!, height * shape.lift, this.z[slot]!);
    this.batch.scale.set(width, height, width);
    this.batch.write(index);
    const frame = this.reducedMotion
      ? STILL_FRAME
      : flipbookFrameAt(age, this.lifeMs[slot]!, sheet.frames);
    flipbookFrameUv(sheet, frame, this.uvRects, index * 4);
  }
}
