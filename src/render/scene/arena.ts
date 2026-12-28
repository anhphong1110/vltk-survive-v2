import {
  DirectionalLight,
  Group,
  HemisphereLight,
  Mesh,
  PlaneGeometry,
  Vector3,
} from "three";
import type { IUniform } from "three";
import {
  createArenaGroundMaterial,
  GROUND_TILE_SPAN,
  GROUND_TILES_PER_SIDE,
} from "../shaders/arenaGround.ts";
import { TONE_MAPPED_HAZE_HEX } from "../shaders/glslChunks.ts";
import { ArenaDecalsBatch } from "./arenaDecals.ts";
import { ArenaPropsBatch } from "./arenaProps.ts";

export const ARENA_BACKGROUND_HEX = TONE_MAPPED_HAZE_HEX;

const HAZE_MARGIN = 16;
const GROUND_SPAN = GROUND_TILES_PER_SIDE * GROUND_TILE_SPAN + HAZE_MARGIN;

export class Arena {
  readonly group = new Group();
  private readonly ground = new Mesh(
    new PlaneGeometry(GROUND_SPAN, GROUND_SPAN).rotateX(-Math.PI / 2),
    createArenaGroundMaterial(),
  );
  private readonly decals = new ArenaDecalsBatch();
  private readonly props: ArenaPropsBatch;
  private readonly skyLight = new HemisphereLight(0xdfe8ff, 0x3a2f28, 1.7);
  private readonly sunLight = new DirectionalLight(0xfff2d6, 1.5);

  constructor(heroPosition: IUniform<Vector3> = { value: new Vector3() }) {
    this.props = new ArenaPropsBatch(heroPosition);
    this.group.name = "arena";
    this.ground.name = "ground";
    this.ground.renderOrder = -3;
    this.sunLight.position.set(4, 10, 6);
    this.group.add(
      this.ground,
      this.decals.batch.mesh,
      this.props.sprites.batch.mesh,
      this.skyLight,
      this.sunLight,
    );
  }

  setPropsVisible(visible: boolean): void {
    const { mesh } = this.props.sprites.batch;
    if ((mesh.parent === this.group) === visible) return;
    if (visible) this.group.add(mesh);
    else this.group.remove(mesh);
  }

  dispose(): void {
    this.ground.geometry.dispose();
    this.ground.material.dispose();
    this.decals.batch.dispose();
    this.props.dispose();
    this.skyLight.dispose();
    this.sunLight.dispose();
    this.group.clear();
  }
}
