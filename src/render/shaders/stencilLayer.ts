import { NotEqualStencilFunc, ReplaceStencilOp } from "three";
import type { Material } from "three";

// Player VFX share one bit and hostile markers draw last: 3 blends per pixel.
export const TRANSPARENT_LAYERS = {
  blobShadow: { stencilBit: 2, renderOrder: 1 },
  vfxFlipbook: { stencilBit: 4, renderOrder: 1.5 },
  burst: { stencilBit: 4, renderOrder: 2 },
  playerField: { stencilBit: 4, renderOrder: 3 },
  groundOutline: { stencilBit: 1, renderOrder: 3.5 },
  groundMarker: { stencilBit: 1, renderOrder: 4 },
} as const;

export type TransparentLayer = keyof typeof TRANSPARENT_LAYERS;

export function limitLayerToOneBlendPerPixel(
  material: Material,
  layer: TransparentLayer,
): void {
  const { stencilBit } = TRANSPARENT_LAYERS[layer];
  material.transparent = true;
  material.depthWrite = false;
  material.stencilWrite = true;
  material.stencilFunc = NotEqualStencilFunc;
  material.stencilRef = stencilBit;
  material.stencilFuncMask = stencilBit;
  material.stencilWriteMask = stencilBit;
  material.stencilZPass = ReplaceStencilOp;
}
