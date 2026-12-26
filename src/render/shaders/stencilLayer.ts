import { NotEqualStencilFunc, ReplaceStencilOp } from "three";
import type { Material } from "three";

export const TRANSPARENT_LAYERS = {
  groundMarker: { stencilBit: 1, renderOrder: 1 },
  blobShadow: { stencilBit: 2, renderOrder: 2 },
  burst: { stencilBit: 4, renderOrder: 3 },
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
