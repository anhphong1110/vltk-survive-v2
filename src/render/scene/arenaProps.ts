import type { IUniform, Vector3 } from "three";
import { createSpriteMaterial } from "../shaders/spriteBillboard.ts";
import { loadManifest } from "../sprites/assetLoader.ts";
import type { AtlasManifest } from "../sprites/atlasUvTable.ts";
import { SpriteBatch } from "../sprites/spriteBatch.ts";
import { placementNoise } from "./placementNoise.ts";

export const PROP_DITHER_RADIUS = 2;
export const PROP_MIN_DEPTH = 25.5;

const PROP_FOOT_V = 0.08;
const STEP = 3;
const STEPS_PER_SIDE = 19;

const BAMBOO = { frame: "bamboo_cluster", size: 4.2 };
const LANTERN = { frame: "bamboo_lantern", size: 2.6 };
const BOULDER = { frame: "moss_boulder", size: 1.7 };
const FERN = { frame: "bamboo_fern", size: 1.5 };

const FAR_SIDE = [BAMBOO, BAMBOO, LANTERN, BAMBOO, BOULDER, BAMBOO] as const;
const CAMERA_SIDE = [FERN, BOULDER, FERN] as const;

export const PROP_COUNT = STEPS_PER_SIDE * 4;

export class ArenaPropsBatch {
  readonly sprites: SpriteBatch;
  private readonly frames: string[] = [];

  constructor(heroPosition: IUniform<Vector3>) {
    this.sprites = new SpriteBatch({
      name: "arenaProps",
      capacity: PROP_COUNT,
      footV: PROP_FOOT_V,
      material: createSpriteMaterial({
        atlas: "sprites/props_z1.webp",
        atlasSize: 1024,
        heroPosition,
        ditherRadius: PROP_DITHER_RADIUS,
        haze: true,
      }),
    });
    for (let step = 0; step < STEPS_PER_SIDE; step += 1) {
      const along = (step - (STEPS_PER_SIDE - 1) / 2) * STEP;
      this.place(along, -1, true);
      this.place(along, -1, false);
      this.place(along, 1, true);
      this.place(along, 1, false);
    }
    this.sprites.batch.commit(PROP_COUNT);
    loadManifest<AtlasManifest>("sprites/props_z1.json", (manifest) =>
      this.applyFrames(manifest),
    );
  }

  private place(along: number, side: 1 | -1, alongX: boolean): void {
    const index = this.frames.length;
    const kinds = side > 0 ? CAMERA_SIDE : FAR_SIDE;
    const kind = kinds[Math.floor(placementNoise(index, 5) * kinds.length)]!;
    const depth = side * (PROP_MIN_DEPTH + placementNoise(index, 6) * 2.5);
    const slide = along + (placementNoise(index, 7) - 0.5) * STEP;
    this.frames.push(kind.frame);
    this.sprites.batch.position.set(
      alongX ? slide : depth,
      0,
      alongX ? depth : slide,
    );
    this.sprites.batch.write(index);
    const size = kind.size * (0.85 + placementNoise(index, 8) * 0.3);
    const flip = placementNoise(index, 9) < 0.5 ? 0 : 1;
    this.sprites.style(index, size, flip, 0, 0);
  }

  private applyFrames({ frames }: AtlasManifest): void {
    this.frames.forEach((frame, index) => {
      const rect = frames[frame];
      if (rect) this.sprites.uvRects.set(rect, index * 4);
    });
    this.sprites.batch.commit(PROP_COUNT);
  }

  dispose(): void {
    this.sprites.batch.dispose();
  }
}
