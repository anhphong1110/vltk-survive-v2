import { AdditiveBlending, MeshBasicMaterial, RingGeometry } from "three";
import { suToWorldUnits } from "../../contracts/index.ts";
import {
  limitLayerToOneBlendPerPixel,
  TRANSPARENT_LAYERS,
} from "../shaders/stencilLayer.ts";
import { InstanceBatch } from "./instanceBatch.ts";
import { createElementPalette } from "./palette.ts";

export const MAX_ACTIVE_BURSTS = 48;
export const DEFAULT_BURST_MS = 320;

const BURST_HEIGHT = 0.05;
const BURST_START_SCALE = 0.3;

function createBurstMaterial(): MeshBasicMaterial {
  const material = new MeshBasicMaterial({ blending: AdditiveBlending });
  limitLayerToOneBlendPerPixel(material, "burst");
  return material;
}

export class BurstBatch {
  readonly batch = new InstanceBatch({
    name: "bursts",
    geometry: new RingGeometry(0.72, 1, 24).rotateX(-Math.PI / 2),
    material: createBurstMaterial(),
    capacity: MAX_ACTIVE_BURSTS,
    tinted: true,
  });
  private readonly x = new Float32Array(MAX_ACTIVE_BURSTS);
  private readonly z = new Float32Array(MAX_ACTIVE_BURSTS);
  private readonly radius = new Float32Array(MAX_ACTIVE_BURSTS);
  private readonly element = new Uint8Array(MAX_ACTIVE_BURSTS);
  private readonly startMs = new Float64Array(MAX_ACTIVE_BURSTS);
  private readonly durationMs = new Float32Array(MAX_ACTIVE_BURSTS);
  private readonly palette = createElementPalette();
  private cursor = 0;

  constructor() {
    this.batch.mesh.renderOrder = TRANSPARENT_LAYERS.burst.renderOrder;
  }

  spawn(
    xSu: number,
    zSu: number,
    radiusSu: number,
    elementIndex: number,
    nowMs: number,
    durationMs = DEFAULT_BURST_MS,
  ): void {
    const slot = this.cursor;
    this.cursor = (slot + 1) % MAX_ACTIVE_BURSTS;
    this.x[slot] = suToWorldUnits(xSu);
    this.z[slot] = suToWorldUnits(zSu);
    this.radius[slot] = suToWorldUnits(radiusSu);
    this.element[slot] = elementIndex;
    this.startMs[slot] = nowMs;
    this.durationMs[slot] = durationMs;
  }

  update(nowMs: number): void {
    let count = 0;
    for (let back = 1; back <= MAX_ACTIVE_BURSTS; back += 1) {
      const slot =
        (this.cursor - back + MAX_ACTIVE_BURSTS) % MAX_ACTIVE_BURSTS;
      const duration = this.durationMs[slot]!;
      const age = (nowMs - this.startMs[slot]!) / duration;
      if (duration <= 0 || age < 0 || age >= 1) continue;
      const fade = 1 - age;
      const size =
        this.radius[slot]! *
        (BURST_START_SCALE + (1 - BURST_START_SCALE) * (1 - fade * fade));
      this.batch.position.set(this.x[slot]!, BURST_HEIGHT, this.z[slot]!);
      this.batch.scale.set(size, 1, size);
      this.batch.write(count);
      this.batch.tint(count, this.palette, this.element[slot]!, fade);
      count += 1;
    }
    this.batch.commit(count);
  }
}
