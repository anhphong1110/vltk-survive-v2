import { ARENA_HALF_WIDTH_SU, type ElementId } from "../../contracts/index.ts";
import { elementRule } from "./references.ts";
import {
  fraction,
  nonNegative,
  nullable,
  object,
  positive,
  positiveUpTo,
} from "./rules.ts";

export interface BuffWardSpec {
  readonly armor: number;
  readonly armorPerLevel: number;
  readonly resist: {
    readonly element: ElementId;
    readonly reduction: number;
  };
  readonly lifeSteal: {
    readonly element: ElementId;
    readonly pct: number;
    readonly pctPerLevel: number;
  } | null;
  readonly reflect: {
    readonly damagePct: number;
    readonly radius: number;
  } | null;
  readonly knockback: {
    readonly hpRatio: number;
    readonly radius: number;
    readonly distance: number;
  } | null;
}

const distance = positiveUpTo(ARENA_HALF_WIDTH_SU);

export const buffWardRule = object<BuffWardSpec>({
  armor: nonNegative,
  armorPerLevel: nonNegative,
  resist: object({ element: elementRule, reduction: fraction }),
  lifeSteal: nullable(
    object({
      element: elementRule,
      pct: fraction,
      pctPerLevel: nonNegative,
    }),
  ),
  reflect: nullable(object({ damagePct: positive, radius: distance })),
  knockback: nullable(
    object({ hpRatio: fraction, radius: distance, distance }),
  ),
});

export function buffWardRadius(ward: BuffWardSpec): number | null {
  return ward.reflect?.radius ?? ward.knockback?.radius ?? null;
}
