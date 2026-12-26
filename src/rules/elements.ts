import {
  ELEMENT_GENERATES,
  ELEMENT_MATCHUPS,
  ELEMENT_OVERCOMES,
  type ElementId,
  type ElementMatchup,
  type ElementMatchupMultipliers,
} from "../contracts/elements.ts";
import { RING_BONUSES, type RingBonusId } from "../contracts/gear.ts";

export type ElementRelation = "sinh" | "khac" | "biKhac" | "neutral";

function classifyRelation(
  source: ElementId,
  target: ElementId,
): ElementRelation {
  if (ELEMENT_GENERATES[source] === target) return "sinh";
  if (ELEMENT_OVERCOMES[source] === target) return "khac";
  if (ELEMENT_OVERCOMES[target] === source) return "biKhac";
  return "neutral";
}

function relationRow(
  source: ElementId,
): Readonly<Record<ElementId, ElementRelation>> {
  return Object.freeze({
    kim: classifyRelation(source, "kim"),
    moc: classifyRelation(source, "moc"),
    thuy: classifyRelation(source, "thuy"),
    hoa: classifyRelation(source, "hoa"),
    tho: classifyRelation(source, "tho"),
  });
}

export const ELEMENT_RELATIONS: Readonly<
  Record<ElementId, Readonly<Record<ElementId, ElementRelation>>>
> = Object.freeze({
  kim: relationRow("kim"),
  moc: relationRow("moc"),
  thuy: relationRow("thuy"),
  hoa: relationRow("hoa"),
  tho: relationRow("tho"),
});

const MATCHUP_BY_RELATION: Readonly<Record<ElementRelation, ElementMatchup>> = {
  sinh: "neutral",
  khac: "advantage",
  biKhac: "disadvantage",
  neutral: "neutral",
};

const VIEN_MAN_DISADVANTAGE: ElementMatchupMultipliers = Object.freeze({
  damageDealt: RING_BONUSES.vienMan.disadvantageDamageDealt,
  damageTaken: RING_BONUSES.vienMan.disadvantageDamageTaken,
  debuff: ELEMENT_MATCHUPS.disadvantage.debuff,
});

export function elementRelation(
  source: ElementId,
  target: ElementId,
): ElementRelation {
  return ELEMENT_RELATIONS[source][target];
}

export function elementMatchup(
  hero: ElementId,
  enemy: ElementId,
): ElementMatchup {
  return MATCHUP_BY_RELATION[elementRelation(hero, enemy)];
}

export function elementMultipliers(
  hero: ElementId,
  enemy: ElementId,
  ringBonus: RingBonusId | null = null,
): ElementMatchupMultipliers {
  const matchup = elementMatchup(hero, enemy);
  if (matchup === "disadvantage" && ringBonus === "vienMan") {
    return VIEN_MAN_DISADVANTAGE;
  }
  return ELEMENT_MATCHUPS[matchup];
}
