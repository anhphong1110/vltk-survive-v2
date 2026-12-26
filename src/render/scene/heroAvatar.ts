import { Mesh, MeshLambertMaterial } from "three";
import { suToWorldUnits } from "../../contracts/index.ts";
import type { HeroSnapshot } from "../../contracts/index.ts";
import { yawFromFacing } from "../math.ts";
import { createFigureGeometry } from "./placeholderGeometry.ts";

const HERO_VISUAL_RADIUS = suToWorldUnits(20);

const HERO_HEX = 0xf2e6c9;
const INVULNERABLE_GLOW_HEX = 0x777777;

export class HeroAvatar {
  readonly mesh = new Mesh(
    createFigureGeometry(),
    new MeshLambertMaterial({ color: HERO_HEX }),
  );

  constructor() {
    this.mesh.name = "hero";
  }

  update(hero: HeroSnapshot, worldX: number, worldZ: number): void {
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
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}
