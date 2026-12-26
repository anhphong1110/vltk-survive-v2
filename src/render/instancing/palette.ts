import { Color } from "three";
import { ELEMENTS } from "../../contracts/index.ts";
import type { ElementId } from "../../contracts/index.ts";

const ELEMENT_HEX: Readonly<Record<ElementId, number>> = {
  kim: 0xd9dce6,
  moc: 0x4fb857,
  thuy: 0x3f8fe0,
  hoa: 0xee5a2c,
  tho: 0xc99a3c,
};

const ALLY_FIRE_CORE_HEX = 0xffe4a3;
const HOSTILE_HEX = 0xff1f5a;
const HOSTILE_BLEND = 0.6;

export function createPalette(hexColors: readonly number[]): Float32Array {
  const palette = new Float32Array(hexColors.length * 3);
  const color = new Color();
  hexColors.forEach((hex, index) => {
    color.setHex(hex).toArray(palette, index * 3);
  });
  return palette;
}

export function createElementPalette(): Float32Array {
  return createPalette(ELEMENTS.map((element) => ELEMENT_HEX[element]));
}

export function createAllegiancePalette(): Float32Array {
  const hostile = new Color(HOSTILE_HEX);
  const blended = ELEMENTS.map((element) =>
    new Color(ELEMENT_HEX[element]).lerp(hostile, HOSTILE_BLEND).getHex(),
  );
  return createPalette([
    ...ELEMENTS.map((element) => ELEMENT_HEX[element]),
    ...blended,
  ]);
}

export function createProjectilePalette(): Float32Array {
  const palette = createAllegiancePalette();
  palette.set(createPalette([ALLY_FIRE_CORE_HEX]), ELEMENTS.indexOf("hoa") * 3);
  return palette;
}

export function allegiancePaletteIndex(
  elementIndex: number,
  hostile: boolean,
): number {
  return hostile ? elementIndex + ELEMENTS.length : elementIndex;
}
