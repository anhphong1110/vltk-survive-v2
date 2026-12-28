import { PlaneGeometry } from "three";
import type { ShaderMaterial } from "three";
import { InstanceBatch } from "../instancing/instanceBatch.ts";
import {
  SPRITE_FOOT_V,
  SPRITE_OUTLINE_ATTRIBUTE,
  SPRITE_STYLE_ATTRIBUTE,
  SPRITE_UV_ATTRIBUTE,
} from "../shaders/spriteBillboard.ts";

export interface SpriteBatchOptions {
  readonly name: string;
  readonly capacity: number;
  readonly material: ShaderMaterial;
  readonly tinted?: boolean;
  readonly footV?: number;
}

export function createSpriteGeometry(footV = SPRITE_FOOT_V): PlaneGeometry {
  return new PlaneGeometry(1, 1).translate(0, 0.5 - footV, 0);
}

export class SpriteBatch {
  readonly batch: InstanceBatch;
  readonly uvRects: Float32Array;
  readonly outlineColors: Float32Array;
  private readonly styles: Float32Array;

  constructor(options: SpriteBatchOptions) {
    this.batch = new InstanceBatch({
      ...options,
      geometry: createSpriteGeometry(options.footV),
    });
    this.uvRects = this.batch.addAttribute(SPRITE_UV_ATTRIBUTE, 4);
    this.styles = this.batch.addAttribute(SPRITE_STYLE_ATTRIBUTE, 4);
    this.outlineColors = this.batch.addAttribute(SPRITE_OUTLINE_ATTRIBUTE, 3);
  }

  style(
    index: number,
    size: number,
    flip: number,
    outlinePixels: number,
    flash: number,
  ): void {
    const offset = index * 4;
    this.styles[offset] = size;
    this.styles[offset + 1] = flip;
    this.styles[offset + 2] = outlinePixels;
    this.styles[offset + 3] = flash;
  }
}
