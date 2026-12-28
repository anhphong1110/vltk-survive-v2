import { suToWorldUnits } from "../../contracts/index.ts";
import { cappedLayers, cappedLifetimeMs } from "../vfx/vfxCues.ts";
import { VFX_STYLES, type VfxCue, type VfxMotion } from "../vfx/vfxTypes.ts";

export const MAX_BURST_OPACITY = 0.65;

const START_SCALE = 0.3;
const MOTIONS: readonly VfxMotion[] = ["grow", "staticRing", "fadeOnly"];
const GROW = MOTIONS.indexOf("grow");
const STATIC = MOTIONS.indexOf("staticRing");

export class BurstPool {
  readonly x: Float32Array;
  readonly z: Float32Array;
  readonly radius: Float32Array;
  readonly element: Uint8Array;
  readonly style: Uint8Array;
  readonly layers: Uint8Array;
  readonly followUid: Uint32Array;
  readonly facing: Float32Array;
  readonly halfAngle: Float32Array;
  private readonly motion: Uint8Array;
  private readonly startMs: Float64Array;
  private readonly durationMs: Float32Array;
  private cursor = 0;

  constructor(readonly capacity: number) {
    this.x = new Float32Array(capacity);
    this.z = new Float32Array(capacity);
    this.radius = new Float32Array(capacity);
    this.element = new Uint8Array(capacity);
    this.style = new Uint8Array(capacity);
    this.layers = new Uint8Array(capacity);
    this.followUid = new Uint32Array(capacity);
    this.facing = new Float32Array(capacity);
    this.halfAngle = new Float32Array(capacity);
    this.motion = new Uint8Array(capacity);
    this.startMs = new Float64Array(capacity);
    this.durationMs = new Float32Array(capacity);
  }

  spawn(
    xSu: number,
    zSu: number,
    radiusSu: number,
    elementIndex: number,
    nowMs: number,
    durationMs: number,
    cue: VfxCue,
    reducedMotion: boolean,
    followUid: number,
  ): number {
    const slot = this.cursor;
    this.cursor = (slot + 1) % this.capacity;
    this.x[slot] = suToWorldUnits(xSu);
    this.z[slot] = suToWorldUnits(zSu);
    this.radius[slot] = suToWorldUnits(radiusSu);
    this.element[slot] = elementIndex;
    this.style[slot] = VFX_STYLES.indexOf(cue.style);
    this.layers[slot] = cappedLayers(cue.layers, reducedMotion);
    this.motion[slot] = MOTIONS.indexOf(
      reducedMotion ? cue.reducedMotionMode : cue.motion,
    );
    this.followUid[slot] = followUid;
    this.startMs[slot] = nowMs;
    this.durationMs[slot] = cappedLifetimeMs(durationMs, reducedMotion);
    this.facing[slot] = 0;
    this.halfAngle[slot] = 0;
    return slot;
  }

  shapeSector(
    slot: number,
    facingRadians: number,
    halfAngleRadians: number,
  ): void {
    this.facing[slot] = facingRadians;
    this.halfAngle[slot] = halfAngleRadians;
  }

  slotFromNewest(back: number): number {
    return (this.cursor - back + this.capacity) % this.capacity;
  }

  ageRatio(slot: number, nowMs: number): number {
    const duration = this.durationMs[slot]!;
    if (duration <= 0) return 1;
    const age = (nowMs - this.startMs[slot]!) / duration;
    return age < 0 ? 1 : age;
  }

  size(slot: number, age: number): number {
    const radius = this.radius[slot]!;
    if (this.motion[slot] !== GROW) return radius;
    const fade = 1 - age;
    return radius * (START_SCALE + (1 - START_SCALE) * (1 - fade * fade));
  }

  alpha(slot: number, age: number): number {
    const fade = this.motion[slot] === STATIC ? 1 : 1 - age;
    return Math.min(fade, MAX_BURST_OPACITY);
  }
}
