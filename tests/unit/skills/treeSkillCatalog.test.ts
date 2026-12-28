import { describe, expect, test } from "vitest";
import {
  createRng,
  seedRngState,
  SECT_SPECS,
  TREE_ONLY_SKILLS,
} from "../../../src/contracts/index.ts";
import { ALL_SKILL_SPECS } from "../../../src/data/skills/catalog.ts";
import { validateSkillSpecs } from "../../../src/data/index.ts";
import {
  skillRadiusSu,
  SKILL_VFX_SPECS,
} from "../../../src/render/vfx/skillVfxCatalog.ts";
import { rollLevelUpOptions, startingHero } from "../../../src/sim/index.ts";
import { skillDetails } from "../../../src/view-models/shared/skillText.ts";

const added = ALL_SKILL_SPECS.filter((spec) =>
  TREE_ONLY_SKILLS.includes(spec.id),
);

describe("tree skill catalog", () => {
  test("adds 3 actives and 1 buff to each playable sect", () => {
    for (const sectId of ["huyenLoi", "lietHoa"] as const) {
      const own = added.filter((spec) => spec.sect === sectId);
      expect(own.filter((spec) => spec.kind === "active")).toHaveLength(3);
      expect(own.filter((spec) => spec.kind === "buff")).toHaveLength(1);
      const listed = [
        ...SECT_SPECS[sectId].activeSkills,
        ...SECT_SPECS[sectId].buffSkills,
      ];
      expect(listed).toEqual(expect.arrayContaining(own.map(({ id }) => id)));
    }
    expect(validateSkillSpecs(ALL_SKILL_SPECS)).toEqual([]);
  });

  test("every new skill and variant has Codex text and a VFX entry", () => {
    for (const spec of added) {
      expect(SKILL_VFX_SPECS[spec.id].element).toBe(spec.element);
      expect(skillRadiusSu(spec.id, null)).toBeGreaterThan(0);
      const variants = spec.kind === "active" ? spec.variants : [];
      for (const variantId of [undefined, ...variants.map(({ id }) => id)]) {
        const lines = skillDetails(spec, variantId ? 4 : 1, variantId);
        expect(lines.length).toBeGreaterThan(1);
        for (const { text } of lines) {
          expect(text).not.toMatch(/undefined|NaN/);
        }
      }
    }
  });

  test("random level-ups never offer tree-only skills", () => {
    const rng = createRng(seedRngState(7, "loot"));
    for (const sectId of ["huyenLoi", "lietHoa"] as const) {
      for (let roll = 0; roll < 50; roll += 1) {
        const options = rollLevelUpOptions(
          startingHero(sectId),
          () => true,
          rng,
        );
        for (const option of options) {
          expect(TREE_ONLY_SKILLS).not.toContain(
            "skillId" in option ? option.skillId : null,
          );
        }
      }
    }
  });
});
