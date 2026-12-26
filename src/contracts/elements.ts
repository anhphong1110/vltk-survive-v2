export const ELEMENTS = ["kim", "moc", "thuy", "hoa", "tho"] as const;
export type ElementId = (typeof ELEMENTS)[number];

export const ELEMENT_OVERCOMES: Readonly<Record<ElementId, ElementId>> = {
  kim: "moc",
  moc: "tho",
  tho: "thuy",
  thuy: "hoa",
  hoa: "kim",
};

export const ELEMENT_GENERATES: Readonly<Record<ElementId, ElementId>> = {
  kim: "thuy",
  thuy: "moc",
  moc: "hoa",
  hoa: "tho",
  tho: "kim",
};

export type ElementMatchup = "advantage" | "neutral" | "disadvantage";

export interface ElementMatchupMultipliers {
  readonly damageDealt: number;
  readonly damageTaken: number;
  readonly debuff: number;
}

export const ELEMENT_MATCHUPS: Readonly<
  Record<ElementMatchup, ElementMatchupMultipliers>
> = {
  advantage: { damageDealt: 1.25, damageTaken: 0.85, debuff: 1 },
  neutral: { damageDealt: 1, damageTaken: 1, debuff: 1 },
  disadvantage: { damageDealt: 0.85, damageTaken: 1.2, debuff: 0.75 },
};
