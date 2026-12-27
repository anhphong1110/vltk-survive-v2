import {
  Box3,
  BoxGeometry,
  BufferAttribute,
  Color,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  Vector3,
} from "three";
import { describe, expect, test } from "vitest";
import { createWorldSnapshot } from "../../src/contracts/index.ts";
import { RenderEngine } from "../../src/render/index.ts";
import { loadModel } from "../../src/render/assets/glbCache.ts";
import { normalizeModel } from "../../src/render/assets/normalizeModel.ts";
import { ZONE1_GROUND_HEX } from "../../src/render/scene/arena.ts";
import { renderSnapshot } from "./render.fixtures.ts";

function createTemplate(height: number): Group {
  const mesh = new Mesh(new BoxGeometry(1, 2, 1), new MeshStandardMaterial());
  mesh.position.set(3, 5, -2);
  const content = new Group();
  content.add(mesh);
  return normalizeModel(content, height);
}

function groundColor(engine: RenderEngine): Color {
  const ground = engine.scene.getObjectByName("ground") as Mesh;
  const colors = ground.geometry.getAttribute("color") as BufferAttribute;
  return new Color().fromBufferAttribute(colors, 0);
}

describe("model loading", () => {
  test("resolves null without a browser", async () => {
    await expect(loadModel("missing.glb", 1)).resolves.toBeNull();
  });

  test("normalizes height, centre and floor", () => {
    const bounds = new Box3().setFromObject(createTemplate(1.8));
    const centre = bounds.getCenter(new Vector3());

    expect(bounds.min.y).toBeCloseTo(0);
    expect(bounds.max.y).toBeCloseTo(1.8);
    expect(centre.x).toBeCloseTo(0);
    expect(centre.z).toBeCloseTo(0);
  });

  test("turns an off-centre -Z front to +X and stays centred", () => {
    const body = new Mesh(new BoxGeometry(1, 2, 1));
    body.position.set(3, 5, -2);
    const front = new Mesh(new BoxGeometry(0.2, 0.2, 1));
    front.position.set(3, 5, -3);
    const content = new Group().add(body, front);

    const template = normalizeModel(content, 2, -Math.PI / 2);
    const bounds = new Box3().setFromObject(template);
    const centre = bounds.getCenter(new Vector3());

    expect(front.getWorldPosition(new Vector3()).x).toBeGreaterThan(0.5);
    expect(bounds.min.y).toBeCloseTo(0);
    expect(centre.x).toBeCloseTo(0);
    expect(centre.z).toBeCloseTo(0);
  });
});

describe("zone 1 arena", () => {
  test("tints the ground and shows bamboo only in waves 1 to 7", () => {
    const engine = new RenderEngine();
    engine.arena.bamboo.attachModel(createTemplate(4.5));
    const world = createWorldSnapshot();
    const tint = new Color(ZONE1_GROUND_HEX);

    world.wave = 7;
    engine.render(renderSnapshot(world), 0);
    expect(groundColor(engine).g).toBeCloseTo(tint.g);
    expect(engine.arena.bamboo.group.visible).toBe(true);

    world.wave = 8;
    engine.render(renderSnapshot(world), 16);
    expect(groundColor(engine).g).not.toBeCloseTo(tint.g);
    expect(engine.arena.bamboo.group.visible).toBe(false);
  });

  test("keeps the bamboo clumps clear of the centre", () => {
    const engine = new RenderEngine();
    engine.arena.bamboo.attachModel(createTemplate(4.5));
    const clumps = engine.arena.bamboo.group.children[0] as InstancedMesh;
    const matrix = new Matrix4();
    const template = createTemplate(4.5);
    template.updateMatrixWorld(true);
    const source = template.getObjectByProperty("type", "Mesh")!;
    const sourceInverse = source.matrixWorld.clone().invert();

    expect(clumps.count).toBe(20);
    for (let index = 0; index < clumps.count; index += 1) {
      clumps.getMatrixAt(index, matrix);
      const origin = new Vector3().setFromMatrixPosition(
        matrix.multiply(sourceInverse),
      );
      expect(Math.hypot(origin.x, origin.z)).toBeGreaterThan(4.5);
    }
  });
});

describe("modelled enemies", () => {
  test("swaps only their capsules for pooled models", () => {
    const engine = new RenderEngine();
    engine.mobs.crossbowmen.attachModel(createTemplate(1.62));
    const world = createWorldSnapshot();
    world.hostileKinds = ["enemy:cuocPhi", "enemy:noTruc"];
    world.enemies.count = 2;
    world.enemies.kindIndex.set([0, 1]);
    world.enemies.radius.fill(15);
    const capsuleScale = (index: number) => {
      const matrix = new Matrix4();
      engine.mobs.enemies.batch.mesh.getMatrixAt(index, matrix);
      return new Vector3().setFromMatrixScale(matrix).x;
    };
    const shownModels = () =>
      engine.mobs.crossbowmen.group.children.filter((slot) => slot.visible);

    engine.render(renderSnapshot(world), 0);

    expect(capsuleScale(0)).toBeGreaterThan(0);
    expect(capsuleScale(1)).toBe(0);
    expect(shownModels()).toHaveLength(1);
    expect(engine.mobs.shadows.batch.mesh.count).toBe(3);

    world.enemies.count = 1;
    engine.render(renderSnapshot(world), 16);

    expect(shownModels()).toHaveLength(0);
  });
});
