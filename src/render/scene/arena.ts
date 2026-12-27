import {
  BufferAttribute,
  Color,
  DirectionalLight,
  Group,
  HemisphereLight,
  Mesh,
  MeshLambertMaterial,
  PlaneGeometry,
} from "three";
import type { BufferGeometry } from "three";
import { ARENA_BOUNDS, suToWorldUnits } from "../../contracts/index.ts";
import { BambooGrove } from "./bambooGrove.ts";

export const ARENA_BACKGROUND_HEX = 0x10141a;
export const ZONE1_GROUND_HEX = 0x30463c;

const ZONE1_FIRST_WAVE = 1;
const ZONE1_LAST_WAVE = 7;

const TILES_PER_SIDE = 24;
const VERTICES_PER_TILE = 6;
const LIGHT_TILE_HEX = 0x4a5743;
const DARK_TILE_HEX = 0x404c3b;

function createCheckerGeometry(): BufferGeometry {
  const indexed = new PlaneGeometry(
    suToWorldUnits(ARENA_BOUNDS.maxX - ARENA_BOUNDS.minX),
    suToWorldUnits(ARENA_BOUNDS.maxZ - ARENA_BOUNDS.minZ),
    TILES_PER_SIDE,
    TILES_PER_SIDE,
  ).rotateX(-Math.PI / 2);
  const geometry = indexed.toNonIndexed();
  indexed.dispose();
  const vertexCount = TILES_PER_SIDE * TILES_PER_SIDE * VERTICES_PER_TILE;
  const colors = new BufferAttribute(new Float32Array(vertexCount * 3), 3);
  paintGround(colors, LIGHT_TILE_HEX, DARK_TILE_HEX);
  geometry.setAttribute("color", colors);
  return geometry;
}

function paintGround(
  colors: BufferAttribute,
  lightHex: number,
  darkHex: number,
): void {
  const light = new Color(lightHex);
  const dark = new Color(darkHex);
  for (let vertex = 0; vertex < colors.count; vertex += 1) {
    const tile = Math.floor(vertex / VERTICES_PER_TILE);
    const row = Math.floor(tile / TILES_PER_SIDE);
    const tint = (row + (tile % TILES_PER_SIDE)) % 2 === 0 ? light : dark;
    colors.setXYZ(vertex, tint.r, tint.g, tint.b);
  }
  colors.needsUpdate = true;
}

export class Arena {
  readonly group = new Group();
  readonly bamboo = new BambooGrove();
  private zone1 = false;
  private readonly ground = new Mesh(
    createCheckerGeometry(),
    new MeshLambertMaterial({ vertexColors: true }),
  );
  private readonly skyLight = new HemisphereLight(0xdfe8ff, 0x3a2f28, 1.7);
  private readonly sunLight = new DirectionalLight(0xfff2d6, 1.5);

  constructor() {
    this.group.name = "arena";
    this.ground.name = "ground";
    this.sunLight.position.set(4, 10, 6);
    this.group.add(
      this.ground,
      this.skyLight,
      this.sunLight,
      this.bamboo.group,
    );
    this.bamboo.group.visible = false;
  }

  setWave(wave: number): void {
    const zone1 = wave >= ZONE1_FIRST_WAVE && wave <= ZONE1_LAST_WAVE;
    if (zone1 === this.zone1) return;
    this.zone1 = zone1;
    this.bamboo.group.visible = zone1;
    paintGround(
      this.ground.geometry.getAttribute("color") as BufferAttribute,
      zone1 ? ZONE1_GROUND_HEX : LIGHT_TILE_HEX,
      zone1 ? ZONE1_GROUND_HEX : DARK_TILE_HEX,
    );
  }

  dispose(): void {
    this.bamboo.dispose();
    this.ground.geometry.dispose();
    this.ground.material.dispose();
    this.skyLight.dispose();
    this.sunLight.dispose();
    this.group.clear();
  }
}
