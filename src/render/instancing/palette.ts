import { Color } from "three";
import { ELEMENTS } from "../../contracts/index.ts";
import {
  ELEMENT_VFX_PALETTES,
  HOSTILE_HEX,
  hexValue,
} from "../vfx/elementPalettes.ts";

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

export function createElementColors(tone: ElementTone): Color[] {
  return elementHexes(tone).map((hex) => new Color(hex));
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
  palette.set(
    createPalette(Array<number>(ELEMENTS.length).fill(hexValue(HOSTILE_HEX))),
    ELEMENTS.length * 3,
  );
  return palette;
}

export function allegiancePaletteIndex(
  elementIndex: number,
  hostile: boolean,
): number {
  return hostile ? elementIndex + ELEMENTS.length : elementIndex;
}
