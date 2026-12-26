import type { ElementId } from "./elements.ts";
import type { SkillTag } from "./skills.ts";

export const CRIT_DAMAGE_MULTIPLIER = 1.5;
export const ARMOR_MITIGATION_BASE = 100;

export const AOE_NARROW_RADIUS = 60;
export const AOE_WIDE_RADIUS = 90;
export const AOE_NARROW_ARMOR_PEN_BONUS = 0.2;
export const AOE_WIDE_TAN_KHI_MULTIPLIER = 0.78;

export const FALLOFF_FULL_DAMAGE_TARGETS = 3;
export const FALLOFF_SLOPE = 0.25;
export const FALLOFF_MIN_MULTIPLIER = 0.35;

export const MIN_EARLY_TELEGRAPH_SECONDS = 0.75;
export const EARLY_TELEGRAPH_LAST_WAVE = 5;

export interface DamagePacket {
  readonly amount: number;
  readonly element: ElementId;
  readonly armorPen: number;
  readonly critChance: number;
  readonly critMultiplier: number;
  readonly aoeRadius: number | null;
  readonly tags: readonly SkillTag[];
}

export type FalloffOrder = "distance" | "hitSequence";

export interface FalloffResult {
  count: number;
  readonly targetIds: Uint32Array;
  readonly multipliers: Float32Array;
}

export type TelegraphShape =
  | { readonly kind: "circle"; readonly radius: number }
  | {
      readonly kind: "ring";
      readonly innerRadius: number;
      readonly outerRadius: number;
    }
  | {
      readonly kind: "cone";
      readonly radius: number;
      readonly halfAngleRadians: number;
    }
  | {
      readonly kind: "line";
      readonly length: number;
      readonly halfWidth: number;
    };

export const TELEGRAPH_KINDS = ["circle", "ring", "cone", "line"] as const;
export type TelegraphKind = TelegraphShape["kind"];
