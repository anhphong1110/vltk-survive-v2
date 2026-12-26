import { describe, expect, test } from "vitest";
import { ELEMENTS, type ElementId } from "../../src/contracts/elements.ts";
import {
  ELEMENT_RELATIONS,
  elementMultipliers,
  elementRelation,
  type ElementRelation,
} from "../../src/rules/elements.ts";

const EXPECTED: Record<ElementId, Record<ElementId, ElementRelation>> = {
  kim: {
    kim: "neutral",
    moc: "khac",
    thuy: "sinh",
    hoa: "biKhac",
    tho: "neutral",
  },
  moc: {
    kim: "biKhac",
    moc: "neutral",
    thuy: "neutral",
    hoa: "sinh",
    tho: "khac",
  },
  thuy: {
    kim: "neutral",
    moc: "sinh",
    thuy: "neutral",
    hoa: "khac",
    tho: "biKhac",
  },
  hoa: {
    kim: "khac",
    moc: "neutral",
    thuy: "biKhac",
    hoa: "neutral",
    tho: "sinh",
  },
  tho: {
    kim: "sinh",
    moc: "biKhac",
    thuy: "khac",
    hoa: "neutral",
    tho: "neutral",
  },
};

const PAIRS = ELEMENTS.flatMap((source) =>
  ELEMENTS.map((target) => [source, target, EXPECTED[source][target]] as const),
);

const BASE_MULTIPLIERS = {
  khac: { damageDealt: 1.25, damageTaken: 0.85, debuff: 1 },
  biKhac: { damageDealt: 0.85, damageTaken: 1.2, debuff: 0.75 },
  sinh: { damageDealt: 1, damageTaken: 1, debuff: 1 },
  neutral: { damageDealt: 1, damageTaken: 1, debuff: 1 },
};

const VIEN_MAN_MULTIPLIERS = {
  ...BASE_MULTIPLIERS,
  biKhac: { damageDealt: 0.925, damageTaken: 1.1, debuff: 0.75 },
};

describe("five elements", () => {
  test("matrix matches the GDD for all 25 pairs", () => {
    expect(ELEMENT_RELATIONS).toEqual(EXPECTED);
  });

  test.each(PAIRS)("%s vs %s is %s", (source, target, relation) => {
    expect(elementRelation(source, target)).toBe(relation);
    expect(elementMultipliers(source, target)).toEqual(
      BASE_MULTIPLIERS[relation],
    );
    expect(elementMultipliers(source, target, "tamTai")).toEqual(
      BASE_MULTIPLIERS[relation],
    );
  });

  test.each(PAIRS)(
    "Viên Mãn halves only the counter penalty: %s vs %s",
    (source, target, relation) => {
      expect(elementMultipliers(source, target, "vienMan")).toEqual(
        VIEN_MAN_MULTIPLIERS[relation],
      );
    },
  );

  test("khac and biKhac mirror each other", () => {
    for (const [source, target, relation] of PAIRS) {
      expect(elementRelation(target, source) === "biKhac").toBe(
        relation === "khac",
      );
    }
  });
});
