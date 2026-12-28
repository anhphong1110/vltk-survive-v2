import type { ElementId } from "../../contracts/elements.ts";
import type { SkillId } from "../../contracts/skills.ts";

export const ELEMENT_SHAPES = [
  "diamond",
  "leaf",
  "drop",
  "flame",
  "bolt",
] as const;
export type ElementShape = (typeof ELEMENT_SHAPES)[number];

export interface ElementVfxPalette {
  readonly primary: string;
  readonly core: string;
  readonly trail: string;
  readonly edge: string;
  readonly shape: ElementShape;
}

export type VfxLayers = 1 | 2 | 3;

export interface ElementVfxRhythm {
  readonly minMs: number;
  readonly maxMs: number;
  readonly minLayers: VfxLayers;
  readonly maxLayers: VfxLayers;
}

export type SkillVfxKind = "projectile" | "aoe" | "buff" | "ground";
export type ReducedMotionMode = "staticRing" | "fadeOnly";

export type SkillVfxAnchor = "caster" | "target";

export interface SkillVfxPalette {
  readonly outer: string;
  readonly mid: string;
  readonly core: string;
}

export interface SkillVfxSpec {
  readonly palette?: SkillVfxPalette;
  readonly skillId: SkillId;
  readonly anchor: SkillVfxAnchor;
  readonly kind: SkillVfxKind;
  readonly element: ElementId;
  readonly layers: VfxLayers;
  readonly lifetimeMs: number;
  readonly radiusSu?: number;
  readonly reducedMotionMode: ReducedMotionMode;
}

export const VFX_STYLES = [
  "ring",
  "crit",
  "shatter",
  "pulse",
  "swap",
] as const;
export type VfxStyle = (typeof VFX_STYLES)[number];

export type VfxMotion = "grow" | ReducedMotionMode;

export interface VfxCue {
  readonly style: VfxStyle;
  readonly layers: VfxLayers;
  readonly motion: VfxMotion;
  readonly reducedMotionMode: ReducedMotionMode;
}
