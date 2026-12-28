import { Color } from "three";
import { ELEMENTS } from "../../contracts/index.ts";
import {
  ELEMENT_VFX_PALETTES,
  HOSTILE_HEX,
  hexValue,
  SKILL_PALETTE_OVERRIDES,
} from "../vfx/elementPalettes.ts";
import type { SkillVfxPalette } from "../vfx/vfxTypes.ts";

export type ElementTone = "primary" | "core" | "trail" | "edge";

const HOSTILE_BLEND = 0.6;

function elementHexes(tone: ElementTone): number[] {
  return ELEMENTS.map((element) =>
    hexValue(ELEMENT_VFX_PALETTES[element][tone]),
  );
}

export function createPalette(hexColors: readonly number[]): Float32Array {
  const palette = new Float32Array(hexColors.length * 3);
  const color = new Color();
  hexColors.forEach((hex, index) => {
    color.setHex(hex).toArray(palette, index * 3);
  });
  return palette;
}

export function createElementPalette(
  tone: ElementTone = "primary",
): Float32Array {
  return createPalette(elementHexes(tone));
}

const OVERRIDE_TONES: Readonly<
  Record<ElementTone, keyof SkillVfxPalette>
> = { primary: "mid", core: "core", trail: "outer", edge: "outer" };

function skinHexes(tone: ElementTone): number[] {
  const overrides = SKILL_PALETTE_OVERRIDES.map((palette) =>
    hexValue(palette[OVERRIDE_TONES[tone]]),
  );
  return [...elementHexes(tone), ...overrides];
}

export function createSkinPalette(
  tone: ElementTone = "primary",
): Float32Array {
  return createPalette(skinHexes(tone));
}

export function createSkinColors(tone: ElementTone): Color[] {
  return skinHexes(tone).map((hex) => new Color(hex));
}

export function createAllegiancePalette(): Float32Array {
  const hostile = new Color(hexValue(HOSTILE_HEX));
  const primaries = elementHexes("primary");
  const blended = primaries.map((hex) =>
    new Color(hex).lerp(hostile, HOSTILE_BLEND).getHex(),
  );
  return createPalette([...primaries, ...blended]);
}

export function createProjectilePalette(): Float32Array {
  const palette = createAllegiancePalette();
  palette.set(
    createPalette([hexValue(ELEMENT_VFX_PALETTES.hoa.core)]),
    ELEMENTS.indexOf("hoa") * 3,
  );
  return palette;
}

export function allegiancePaletteIndex(
  elementIndex: number,
  hostile: boolean,
): number {
  return hostile ? elementIndex + ELEMENTS.length : elementIndex;
}
