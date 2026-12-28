import { Vector3 } from "three";
import type { IUniform } from "three";
import type { HeroSnapshot } from "../../contracts/index.ts";
import { createSpriteMaterial } from "../shaders/spriteBillboard.ts";
import { loadManifest } from "../sprites/assetLoader.ts";
import { AtlasUvTable, type AtlasManifest } from "../sprites/atlasUvTable.ts";
import { SpriteBatch } from "../sprites/spriteBatch.ts";
import {
  facingSector,
  SECTOR_DIRECTION,
  SECTOR_FLIP,
} from "../sprites/spriteDirections.ts";
import { HeroAnimator } from "./heroAnimator.ts";

export const HERO_SPRITE_SIZE = 1.75;

const ATLAS_SIZE = 2048;
const INVULNERABLE_FLASH = 0.22;

export class HeroAvatar {
  private readonly sprite: SpriteBatch;
  private readonly atlas = new AtlasUvTable(["hero_huyenLoi"]);
  private readonly animator = new HeroAnimator();

  constructor(heroPosition: IUniform<Vector3> = { value: new Vector3() }) {
    this.sprite = new SpriteBatch({
      name: "hero",
      capacity: 1,
      material: createSpriteMaterial({
        atlas: "sprites/hero_huyenLoi.webp",
        atlasSize: ATLAS_SIZE,
        heroPosition,
        ditherRadius: 0,
      }),
    });
    this.sprite.batch.write(0);
    this.sprite.style(0, HERO_SPRITE_SIZE, 0, 0, 0);
    this.sprite.batch.commit(1);
    loadManifest<AtlasManifest>("sprites/hero_huyenLoi.json", (manifest) =>
      this.atlas.fill(manifest),
    );
  }

  get mesh() {
    return this.sprite.batch.mesh;
  }

  update(
    hero: HeroSnapshot,
    worldX: number,
    worldZ: number,
    nowMs: number,
  ): void {
    this.mesh.position.set(worldX, 0, worldZ);
    this.animator.update(hero, nowMs);
    const facing = facingSector(hero.facingRadians);
    this.atlas.copy(
      this.atlas.offset(
        0,
        this.animator.animation,
        SECTOR_DIRECTION[facing]!,
        this.animator.frame,
      ),
      this.sprite.uvRects,
      0,
    );
    this.sprite.style(
      0,
      HERO_SPRITE_SIZE,
      SECTOR_FLIP[facing]!,
      0,
      hero.invulnerable ? INVULNERABLE_FLASH : 0,
    );
    this.sprite.batch.commit(1);
  }

  dispose(): void {
    this.sprite.batch.dispose();
  }
}
