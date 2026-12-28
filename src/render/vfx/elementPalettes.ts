import type { ElementId } from "../../contracts/elements.ts";
import type { ElementVfxPalette, ElementVfxRhythm } from "./vfxTypes.ts";

export const HOSTILE_HEX = "#FF1F5A";
export const INK_HEX = "#101820";
export const PAPER_HEX = "#F0E7D3";

export const PLAYER_THUNDER_VFX_PALETTE: ElementVfxPalette = {
  primary: "#FFE27A",
  core: "#FFFDF0",
  trail: "#F2B33D",
  edge: "#E8832A",
  shape: "bolt",
};

export const ELEMENT_VFX_PALETTES: Readonly<
  Record<ElementId, ElementVfxPalette>
> = {
  kim: {
    primary: "#FCE39A",
    core: "#FFF9DD",
    trail: "#CEAE62",
    edge: "#382D16",
    shape: "diamond",
  },
  moc: {
    primary: "#82E6A3",
    core: "#DAFFCF",
    trail: "#409A70",
    edge: "#103725",
    shape: "leaf",
  },
  thuy: {
    primary: "#80DCFF",
    core: "#E0FAFF",
    trail: "#478FC4",
    edge: "#102B45",
    shape: "drop",
  },
  hoa: {
    primary: "#FF946F",
    core: "#FFE4A3",
    trail: "#D25943",
    edge: "#481D21",
    shape: "flame",
  },
  tho: PLAYER_THUNDER_VFX_PALETTE,
};

export const ELEMENT_VFX_RHYTHMS: Readonly<
  Record<ElementId, ElementVfxRhythm>
> = {
  kim: { minMs: 180, maxMs: 320, minLayers: 2, maxLayers: 2 },
  moc: { minMs: 250, maxMs: 450, minLayers: 2, maxLayers: 2 },
  thuy: { minMs: 240, maxMs: 420, minLayers: 2, maxLayers: 3 },
  hoa: { minMs: 200, maxMs: 380, minLayers: 2, maxLayers: 3 },
  tho: { minMs: 160, maxMs: 340, minLayers: 2, maxLayers: 2 },
};

export function hexValue(hex: string): number {
  return Number.parseInt(hex.slice(1), 16);
}
