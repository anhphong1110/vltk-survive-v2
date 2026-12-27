import type { SkillId } from "../../contracts/skills.ts";
import { SKILL_VFX_SPECS } from "./skillVfxCatalog.ts";
import type { VfxCue, VfxLayers } from "./vfxTypes.ts";

export const REDUCED_MOTION_MAX_LAYERS = 1;
export const REDUCED_MOTION_MAX_MS = 250;

export function cappedLayers(
  layers: VfxLayers,
  reducedMotion: boolean,
): VfxLayers {
  return reducedMotion ? REDUCED_MOTION_MAX_LAYERS : layers;
}

export function cappedLifetimeMs(
  lifetimeMs: number,
  reducedMotion: boolean,
): number {
  return reducedMotion
    ? Math.min(lifetimeMs, REDUCED_MOTION_MAX_MS)
    : lifetimeMs;
}

export const VFX_CUES = {
  hit: {
    style: "ring",
    layers: 1,
    motion: "grow",
    reducedMotionMode: "staticRing",
  },
  kill: {
    style: "ring",
    layers: 2,
    motion: "grow",
    reducedMotionMode: "fadeOnly",
  },
  crit: {
    style: "crit",
    layers: 2,
    motion: "grow",
    reducedMotionMode: "staticRing",
  },
  shatter: {
    style: "shatter",
    layers: 2,
    motion: "grow",
    reducedMotionMode: "fadeOnly",
  },
  stunPulse: {
    style: "pulse",
    layers: 1,
    motion: "staticRing",
    reducedMotionMode: "staticRing",
  },
  elementSwap: {
    style: "swap",
    layers: 2,
    motion: "staticRing",
    reducedMotionMode: "staticRing",
  },
} as const satisfies Record<string, VfxCue>;

export const SKILL_CUES = Object.fromEntries(
  Object.values(SKILL_VFX_SPECS).map((spec) => [
    spec.skillId,
    {
      style: "ring",
      layers: spec.layers,
      motion: "fadeOnly",
      reducedMotionMode: spec.reducedMotionMode,
    },
  ]),
) as Readonly<Record<SkillId, VfxCue>>;
