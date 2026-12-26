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

export const ARENA_BACKGROUND_HEX = 0x10141a;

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
  geometry.setAttribute("color", createCheckerColors());
  return geometry;
}

function createCheckerColors(): BufferAttribute {
  const vertexCount = TILES_PER_SIDE * TILES_PER_SIDE * VERTICES_PER_TILE;
  const colors = new BufferAttribute(new Float32Array(vertexCount * 3), 3);
  const light = new Color(LIGHT_TILE_HEX);
  const dark = new Color(DARK_TILE_HEX);
  for (let vertex = 0; vertex < vertexCount; vertex += 1) {
    const tile = Math.floor(vertex / VERTICES_PER_TILE);
    const row = Math.floor(tile / TILES_PER_SIDE);
    const tint = (row + (tile % TILES_PER_SIDE)) % 2 === 0 ? light : dark;
    colors.setXYZ(vertex, tint.r, tint.g, tint.b);
  }
  return colors;
}

export class Arena {
  readonly group = new Group();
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
    this.group.add(this.ground, this.skyLight, this.sunLight);
  }

  dispose(): void {
    this.ground.geometry.dispose();
    this.ground.material.dispose();
    this.skyLight.dispose();
    this.sunLight.dispose();
    this.group.clear();
  }
}
