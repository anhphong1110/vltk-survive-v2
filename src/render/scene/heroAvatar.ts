import { Mesh, MeshLambertMaterial } from "three";
import type { Group } from "three";
import { suToWorldUnits } from "../../contracts/index.ts";
import type { HeroSnapshot } from "../../contracts/index.ts";
import { yawFromFacing } from "../math.ts";
import { HeroModel } from "./heroModel.ts";
import { createFigureGeometry } from "./placeholderGeometry.ts";

const HERO_VISUAL_RADIUS = suToWorldUnits(20);

const HERO_HEX = 0xf2e6c9;
const INVULNERABLE_GLOW_HEX = 0x777777;

export class HeroAvatar {
  readonly mesh = new Mesh(
    createFigureGeometry(),
    new MeshLambertMaterial({ color: HERO_HEX }),
  );

  readonly model = new HeroModel();

  constructor() {
    this.mesh.name = "hero";
  }

  attachModel(template: Group): void {
    this.model.attach(template);
    this.mesh.visible = false;
  }

  update(
    hero: HeroSnapshot,
    worldX: number,
    worldZ: number,
    nowMs: number,
  ): void {
    this.model.update(hero, worldX, worldZ, nowMs);
    const stretch = hero.dashing ? 1.35 : 1;
    this.mesh.position.set(worldX, 0, worldZ);
    this.mesh.rotation.y = yawFromFacing(hero.facingRadians);
    this.mesh.scale.set(
      HERO_VISUAL_RADIUS * stretch,
      HERO_VISUAL_RADIUS / stretch,
      HERO_VISUAL_RADIUS,
    );
    this.mesh.material.emissive.setHex(
      hero.invulnerable ? INVULNERABLE_GLOW_HEX : 0,
    );
  }

  dispose(): void {
    this.model.dispose();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}
