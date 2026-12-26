import { describe, expect, it } from "vitest";
import {
  GEAR_RARITIES,
  GEAR_SETS,
  GEAR_SLOTS,
  LEGENDARY_EFFECTS,
  POTIONS,
} from "../../src/contracts/index.ts";
import {
  GEAR_SET_SPECS,
  GEAR_TEMPLATE_SPECS,
  GEM_SPECS,
  HUYEN_LOI_SKILL_SPECS,
  LEGENDARY_EFFECT_SPECS,
  MANUAL_SPECS,
  POTION_CATALOG,
  REFORGE_POOL_SPECS,
  RELIC_SPECS,
  validateGearSetSpecs,
  validateGearTemplateSpecs,
  validateGemSpecs,
  validateLegendaryEffectSpecs,
  validatePotionSpecs,
  validateReforgePoolSpecs,
  validateRelicSpecs,
  validateTomeSpecs,
} from "../../src/data/index.ts";
import { crossReferenceInspections } from "../../src/data/schema/crossReferences.ts";
import { collectIssues } from "../../src/data/schema/issues.ts";

describe("gear catalog", () => {
  it.each([
    ["templates", validateGearTemplateSpecs, GEAR_TEMPLATE_SPECS],
    ["sets", validateGearSetSpecs, GEAR_SET_SPECS],
    ["gems", validateGemSpecs, GEM_SPECS],
    ["reforge pools", validateReforgePoolSpecs, REFORGE_POOL_SPECS],
    ["legendaries", validateLegendaryEffectSpecs, LEGENDARY_EFFECT_SPECS],
    ["manuals", validateTomeSpecs, MANUAL_SPECS],
    ["relics", validateRelicSpecs, RELIC_SPECS],
    ["potions", validatePotionSpecs, POTION_CATALOG],
  ] as const)("passes schema validation for %s", (_, validate, specs) => {
    expect(validate(specs)).toEqual([]);
  });

  it("covers every catalogued id", () => {
    expect(GEAR_TEMPLATE_SPECS).toHaveLength(28);
    const bySet = (setId: string | null) =>
      GEAR_TEMPLATE_SPECS.filter(
        (gear) => gear.setId === setId && gear.legendaryEffectId === null,
      );
    expect(bySet(null)).toHaveLength(10);
    for (const setId of GEAR_SETS) expect(bySet(setId)).toHaveLength(4);
    expect(GEAR_SET_SPECS.map((set) => set.id)).toEqual(GEAR_SETS);
    expect(GEM_SPECS).toHaveLength(5);
    expect(REFORGE_POOL_SPECS.map((pool) => pool.slot)).toEqual(GEAR_SLOTS);
    expect(LEGENDARY_EFFECT_SPECS.map((spec) => spec.id)).toEqual(
      LEGENDARY_EFFECTS,
    );
    expect(MANUAL_SPECS).toHaveLength(16);
    expect(POTION_CATALOG.map((potion) => potion.id)).toEqual(POTIONS);
    expect(RELIC_SPECS).toHaveLength(5);
  });

  it("satisfies the gear cross references", () => {
    const content = {
      skills: HUYEN_LOI_SKILL_SPECS,
      enemies: [],
      affixes: [],
      bosses: [],
      waves: [],
      gear: GEAR_TEMPLATE_SPECS,
      gearSets: GEAR_SET_SPECS,
      legendaries: LEGENDARY_EFFECT_SPECS,
      tomes: MANUAL_SPECS,
    };
    const issues = collectIssues((report) => {
      for (const inspect of crossReferenceInspections) inspect(content, report);
    });
    const gearIssues = issues.filter(
      (issue) =>
        issue.path.startsWith("gear") ||
        (issue.path.startsWith("legendaries") &&
          issue.code === "invalidCount"),
    );
    expect(gearIssues).toEqual([]);
    for (const slot of GEAR_SLOTS) {
      for (const rarity of GEAR_RARITIES) {
        expect(
          GEAR_TEMPLATE_SPECS.some(
            (gear) => gear.slot === slot && gear.rarities.includes(rarity),
          ),
        ).toBe(true);
      }
    }
  });
});
