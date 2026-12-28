import { describe, expect, test } from "vitest";
import { ELEMENTS, type SkillId } from "../../src/contracts/index.ts";
import { RenderEngine } from "../../src/render/index.ts";
import {
  HUYEN_LOI_GOLD,
  paletteIndexOf,
} from "../../src/render/vfx/elementPalettes.ts";
import { SKILL_VFX_SPECS } from "../../src/render/vfx/skillVfxCatalog.ts";
import { attribute, castEvent, damaged, draw, show } from "./vfx.harness.ts";

const GOLD_SKILLS: readonly SkillId[] = [
  "loiTruongTran",
  "thienLoiVong",
  "nguLoiOanhDinh",
  "banThachLoiGiap",
];

describe("Huyền Lôi gold palette", () => {
  test("overrides only the four new skills", () => {
    const overridden = (Object.keys(SKILL_VFX_SPECS) as SkillId[]).filter(
      (skillId) => SKILL_VFX_SPECS[skillId].palette !== undefined,
    );
    expect(overridden.sort()).toEqual([...GOLD_SKILLS].sort());
    for (const skillId of GOLD_SKILLS) {
      expect(SKILL_VFX_SPECS[skillId].palette).toBe(HUYEN_LOI_GOLD);
    }
  });

  test.each([
    ["loiTruongTran", paletteIndexOf(HUYEN_LOI_GOLD)],
    ["loiTrong", ELEMENTS.indexOf("tho")],
  ] as const)("tints %s hit bursts", (skillId, index) => {
    const engine = new RenderEngine();
    show(engine, damaged({ skillId }));
    draw(engine, 0);

    expect(
      attribute(engine.mobs.bursts.batch, "instanceBurst", 0)[3],
    ).toBe(index);
  });

  test("tints the cast ring", () => {
    const engine = new RenderEngine();
    show(engine, castEvent("loiTruongTran"));
    draw(engine, 0);

    expect(
      attribute(engine.mobs.bursts.batch, "instanceBurst", 0)[3],
    ).toBe(paletteIndexOf(HUYEN_LOI_GOLD));
  });
});
