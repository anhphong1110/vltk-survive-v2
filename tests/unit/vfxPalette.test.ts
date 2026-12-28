import { describe, expect, test } from "vitest";
import { Color } from "three";
import {
  createWorldSnapshot,
  ELEMENTS,
  type SkillId,
} from "../../src/contracts/index.ts";
import { RenderEngine } from "../../src/render/index.ts";
import {
  ELEMENT_VFX_PALETTES,
  PLAYER_THUNDER_VFX_PALETTE,
} from "../../src/render/vfx/elementPalettes.ts";
import { SKILL_VFX_SPECS } from "../../src/render/vfx/skillVfxCatalog.ts";
import {
  attribute,
  castEvent,
  damaged,
  draw,
  hexOf,
  show,
} from "./vfx.harness.ts";

const THUNDER_SKILLS: readonly SkillId[] = [
  "lienLoi",
  "loiTrong",
  "tranPhu",
  "thienTeTanLoi",
  "loiKiemTran",
  "lietDiaChan",
  "hoTheLoiCuong",
  "danLoiQuyNguyen",
  "loiTruongTran",
  "thienLoiVong",
  "nguLoiOanhDinh",
  "banThachLoiGiap",
];

describe("Huyền Lôi gold palette", () => {
  test("drives every thunder skill from one central config", () => {
    const thunder = Object.values(SKILL_VFX_SPECS)
      .filter(({ element }) => element === "tho")
      .map(({ skillId }) => skillId);

    expect(thunder.sort()).toEqual([...THUNDER_SKILLS].sort());
    expect(ELEMENT_VFX_PALETTES.tho).toBe(PLAYER_THUNDER_VFX_PALETTE);
  });

  test.each(["loiTrong", "loiTruongTran"] as const)(
    "tints %s hit bursts with the thunder palette",
    (skillId) => {
      const engine = new RenderEngine();
      show(engine, damaged({ skillId }));
      draw(engine, 0);
      const { batch } = engine.mobs.bursts;
      const color = new Color();
      batch.mesh.getColorAt(0, color);

      expect(attribute(batch, "instanceBurst", 0)[3]).toBe(
        ELEMENTS.indexOf("tho"),
      );
      expect(`#${color.getHexString().toUpperCase()}`).toBe(
        PLAYER_THUNDER_VFX_PALETTE.primary,
      );
    },
  );

  test("tints the cast ring of a new skill", () => {
    const engine = new RenderEngine();
    show(engine, castEvent("nguLoiOanhDinh"));
    draw(engine, 0);

    expect(
      attribute(engine.mobs.bursts.batch, "instanceBurst", 0)[3],
    ).toBe(ELEMENTS.indexOf("tho"));
  });

  test("borders a new skill's player field with the thunder palette", () => {
    const world = createWorldSnapshot();
    world.fields.count = 1;
    world.fields.radius.fill(80);
    world.fields.elementIndex.fill(ELEMENTS.indexOf("tho"));
    const engine = new RenderEngine();
    draw(engine, 0, world);
    const { batch } = engine.mobs.playerFields;

    expect(hexOf(attribute(batch, "instanceEdge", 0))).toBe(
      PLAYER_THUNDER_VFX_PALETTE.edge,
    );
    expect(hexOf(attribute(batch, "instanceCore", 0))).toBe(
      PLAYER_THUNDER_VFX_PALETTE.core,
    );
  });
});
