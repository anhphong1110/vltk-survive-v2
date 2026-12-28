import { Matrix4, Mesh, Quaternion, Vector3 } from "three";
import type { BufferGeometry, Material } from "three";
import { describe, expect, test, vi } from "vitest";
import {
  createWorldSnapshot,
  ENTITY_FLAGS,
  MAX_ACTIVE_ENEMIES,
  MAX_ACTIVE_FIELDS,
  MAX_ACTIVE_PICKUPS,
  MAX_ACTIVE_PROJECTILES,
  MAX_ACTIVE_TELEGRAPHS,
  PERFORMANCE_TARGETS,
  SU_PER_WORLD_UNIT,
  TELEGRAPH_KINDS,
} from "../../src/contracts/index.ts";
import {
  MAX_ACTIVE_BURSTS,
  PIXEL_RATIO_CAPS,
  RenderEngine,
} from "../../src/render/index.ts";
import type { FrameRenderer, InstanceBatch } from "../../src/render/index.ts";
import { createWorstCaseWorld, renderSnapshot } from "./render.fixtures.ts";

function instanceTransform(batch: InstanceBatch, index: number) {
  const matrix = new Matrix4();
  batch.mesh.getMatrixAt(index, matrix);
  const position = new Vector3();
  const rotation = new Quaternion();
  const scale = new Vector3();
  matrix.decompose(position, rotation, scale);
  return { position, rotation, scale };
}

function sceneMeshes(engine: RenderEngine): Mesh[] {
  const meshes: Mesh[] = [];
  engine.scene.traverse((object) => {
    if (object instanceof Mesh) meshes.push(object);
  });
  return meshes;
}

function createFakeRenderer() {
  return {
    info: { render: { calls: 7, triangles: 1234 } },
    setPixelRatio: vi.fn(),
    setSize: vi.fn(),
    render: vi.fn(),
    dispose: vi.fn(),
  } satisfies FrameRenderer;
}

describe("worst-case frame", () => {
  const engine = new RenderEngine();
  for (let index = 0; index < MAX_ACTIVE_BURSTS + 8; index += 1) {
    engine.spawnBurst(0, 0, 50, 0, 1000);
  }
  engine.spawnFlipbook("loiTrong", 0, 0, 100, 1000);
  engine.render(renderSnapshot(createWorstCaseWorld()), 1100);
  const hostileShadows = MAX_ACTIVE_PROJECTILES / 2;

  test("batches every entity category into one instanced mesh", () => {
    const { mobs } = engine;
    expect(mobs.enemies.batch.mesh.count).toBe(MAX_ACTIVE_ENEMIES);
    expect(mobs.projectiles.batch.mesh.count).toBe(MAX_ACTIVE_PROJECTILES);
    expect(mobs.shadows.batch.mesh.count).toBe(
      MAX_ACTIVE_ENEMIES + 1 + hostileShadows,
    );
    expect(mobs.telegraphOutlines.batch.mesh.count).toBe(MAX_ACTIVE_TELEGRAPHS);
    expect(mobs.groundMarkers.batch.mesh.count).toBe(MAX_ACTIVE_TELEGRAPHS);
    expect(mobs.playerFields.batch.mesh.count).toBe(MAX_ACTIVE_FIELDS);
    expect(mobs.pickups.batch.mesh.count).toBe(MAX_ACTIVE_PICKUPS);
    expect(mobs.bursts.batch.mesh.count).toBe(MAX_ACTIVE_BURSTS);
  });

  test("stays far below the draw call budget", () => {
    const stats = engine.perf.sample();
    expect(sceneMeshes(engine)).toHaveLength(21);
    expect(stats.drawCalls).toBe(19);
    expect(stats.drawCalls).toBeLessThanOrEqual(
      PERFORMANCE_TARGETS.maxDrawCalls,
    );
    expect(stats.triangles).toBeGreaterThan(0);
    expect(stats.activeInstances).toBe(
      80 + 81 + 100 + 64 + 256 + 256 + 48 + 50 + MAX_ACTIVE_TELEGRAPHS + 1,
    );
  });

  test("limits transparent draws to the overdraw budget", () => {
    const transparent = sceneMeshes(engine)
      .map((mesh) => mesh.material as Material)
      .filter((material) => material.transparent);
    const layerBits = new Set(transparent.map((material) => material.stencilRef));

    expect(transparent.every((material) => material.stencilWrite)).toBe(true);
    expect(layerBits.size).toBeLessThanOrEqual(
      PERFORMANCE_TARGETS.maxTransparentLayers,
    );
  });
});

describe("entity placement", () => {
  test("interpolates between ticks and converts units", () => {
    const world = createWorldSnapshot();
    world.enemies.count = 1;
    world.enemies.previousX[0] = 100;
    world.enemies.x[0] = 200;
    world.enemies.previousZ[0] = -50;
    world.enemies.z[0] = 50;
    world.enemies.radius[0] = SU_PER_WORLD_UNIT;
    world.projectiles.count = 1;
    world.projectiles.previousX[0] = 0;
    world.projectiles.x[0] = 400;
    const engine = new RenderEngine();

    engine.render(renderSnapshot(world, 0.25), 0);

    const enemy = instanceTransform(engine.mobs.enemies.batch, 0);
    expect(enemy.position.x).toBeCloseTo(125 / SU_PER_WORLD_UNIT);
    expect(enemy.position.z).toBeCloseTo(-25 / SU_PER_WORLD_UNIT);
    expect(enemy.scale.x).toBeCloseTo(1);
    expect(
      instanceTransform(engine.mobs.projectiles.batch, 0).position.x,
    ).toBeCloseTo(100 / SU_PER_WORLD_UNIT);
  });

  test("keeps the camera centred on the interpolated hero", () => {
    const world = createWorldSnapshot();
    world.hero.previousX = 100;
    world.hero.x = 300;
    world.hero.previousZ = world.hero.z = -400;
    const engine = new RenderEngine();

    engine.render(renderSnapshot(world, 0.5), 0);

    const centre = engine.isometric.screenToGround(0, 0, { x: 0, z: 0 });
    expect(centre.x).toBeCloseTo(200, 2);
    expect(centre.z).toBeCloseTo(-400, 2);
    expect(engine.hero.mesh.position.x).toBeCloseTo(200 / SU_PER_WORLD_UNIT);
  });

  test("maps screen up to the top of the view", () => {
    const { isometric } = new RenderEngine();
    const up = isometric.screenDirectionToGround(0, 1, { x: 0, z: 0 });
    const projected = new Vector3(up.x, 0, up.z).project(isometric.camera);

    expect(projected.x).toBeCloseTo(0);
    expect(projected.y).toBeGreaterThan(0);
  });

  test("turns meshes so local +X follows the facing direction", () => {
    const world = createWorldSnapshot();
    world.enemies.count = 1;
    world.enemies.radius[0] = SU_PER_WORLD_UNIT;
    world.enemies.facingRadians[0] = Math.PI / 2;
    const engine = new RenderEngine();

    engine.render(renderSnapshot(world), 0);

    const { rotation } = instanceTransform(engine.mobs.enemies.batch, 0);
    const forward = new Vector3(1, 0, 0).applyQuaternion(rotation);
    expect(forward.z).toBeCloseTo(1);
  });

  test("starts line telegraphs at their origin", () => {
    const world = createWorldSnapshot();
    world.telegraphs.count = 1;
    world.telegraphs.shapeIndex[0] = TELEGRAPH_KINDS.indexOf("line");
    world.telegraphs.extentA[0] = 200;
    world.telegraphs.extentB[0] = 25;
    const engine = new RenderEngine();

    engine.render(renderSnapshot(world), 0);

    const marker = instanceTransform(engine.mobs.groundMarkers.batch, 0);
    expect(marker.position.x).toBeCloseTo(2);
    expect(marker.scale.x).toBeCloseTo(4);
    expect(marker.scale.z).toBeCloseTo(1);
  });

  test("writes higher-progress telegraphs first", () => {
    const world = createWorldSnapshot();
    world.telegraphs.count = 3;
    world.telegraphs.x.set(
      [1, 2, 3].map((units) => units * SU_PER_WORLD_UNIT),
    );
    world.telegraphs.progress.set([0.2, 0.5, 0.9]);
    const engine = new RenderEngine();

    engine.render(renderSnapshot(world), 0);

    const { batch } = engine.mobs.groundMarkers;
    expect(
      [0, 1, 2].map((index) => instanceTransform(batch, index).position.x),
    ).toEqual([3, 2, 1]);
  });

  test("splits hostile fields from player fields", () => {
    const world = createWorldSnapshot();
    world.fields.count = 2;
    world.fields.x.set([SU_PER_WORLD_UNIT, 2 * SU_PER_WORLD_UNIT]);
    world.fields.hostile.set([0, 1]);
    const engine = new RenderEngine();

    engine.render(renderSnapshot(world), 0);

    const { groundMarkers, playerFields } = engine.mobs;
    expect(groundMarkers.batch.mesh.count).toBe(1);
    expect(playerFields.batch.mesh.count).toBe(1);
    expect(
      instanceTransform(groundMarkers.batch, 0).position.x,
    ).toBeCloseTo(2);
    expect(instanceTransform(playerFields.batch, 0).position.x).toBeCloseTo(1);
  });

  test("writes the newest burst first", () => {
    const engine = new RenderEngine();
    engine.spawnBurst(SU_PER_WORLD_UNIT, 0, 50, 0, 0);
    engine.spawnBurst(2 * SU_PER_WORLD_UNIT, 0, 50, 0, 10);

    engine.render(renderSnapshot(createWorldSnapshot()), 20);

    const { batch } = engine.mobs.bursts;
    expect(instanceTransform(batch, 0).position.x).toBeCloseTo(2);
    expect(instanceTransform(batch, 1).position.x).toBeCloseTo(1);
  });

  test("drives animation attributes from entity state", () => {
    const world = createWorldSnapshot();
    world.enemies.count = 1;
    world.enemies.x[0] = 5;
    world.enemies.hpRatio[0] = 0.5;
    world.enemies.flags[0] = ENTITY_FLAGS.windup | ENTITY_FLAGS.recentlyHit;
    const engine = new RenderEngine();
    const attribute = (name: string) =>
      engine.mobs.enemies.batch.mesh.geometry.getAttribute(name);

    engine.render(renderSnapshot(world), 0);

    const motion = attribute("instanceMotion");
    expect([motion.getY(0), motion.getZ(0), motion.getW(0)]).toEqual([1, 1, 1]);
    expect(attribute("instanceStatus").getY(0)).toBeCloseTo(0.5);
  });

  test("hides emptied batches and reuses their buffers", () => {
    const engine = new RenderEngine();
    const world = createWorstCaseWorld();
    engine.render(renderSnapshot(world), 0);
    const buffers = () =>
      engine.mobs.batches.map((batch) => batch.mesh.instanceMatrix.array);
    const first = buffers();
    world.enemies.count = world.projectiles.count = 0;
    world.telegraphs.count = world.fields.count = world.pickups.count = 0;

    engine.render(renderSnapshot(world), 16);

    expect(engine.mobs.enemies.batch.mesh.visible).toBe(false);
    expect(engine.mobs.countActiveInstances()).toBe(1);
    expect(engine.perf.sample().drawCalls).toBe(5);
    buffers().forEach((buffer, index) => expect(buffer).toBe(first[index]));
  });

  test("expires bursts after their duration", () => {
    const engine = new RenderEngine();
    const snapshot = renderSnapshot(createWorldSnapshot());
    engine.spawnBurst(0, 0, 50, 0, 0, 100);

    engine.render(snapshot, 50);
    expect(engine.mobs.bursts.batch.mesh.count).toBe(1);
    engine.render(snapshot, 100);
    expect(engine.mobs.bursts.batch.mesh.count).toBe(0);
  });
});

describe("renderer lifecycle", () => {
  test("applies a capped resize on the next frame", () => {
    const renderer = createFakeRenderer();
    const engine = new RenderEngine({
      renderer,
      pixelRatioCap: PIXEL_RATIO_CAPS.mobile,
    });
    engine.resize(360, 740, 3);
    expect(renderer.setSize).not.toHaveBeenCalled();

    engine.render(renderSnapshot(createWorldSnapshot()), 0);

    expect(renderer.setPixelRatio).toHaveBeenCalledWith(1.5);
    expect(renderer.setSize).toHaveBeenCalledWith(360, 740, false);
    expect(engine.isometric.camera.aspect).toBeCloseTo(360 / 740);
    expect(engine.perf.sample().drawCalls).toBe(7);
  });

  test("releases every GPU resource once", () => {
    const renderer = createFakeRenderer();
    const disposer = vi.fn();
    const released = vi.fn();
    const engine = new RenderEngine({ renderer });
    engine.addDisposer(disposer);
    const resources = new Set<BufferGeometry | Material>();
    for (const mesh of sceneMeshes(engine)) {
      resources.add(mesh.geometry).add(mesh.material as Material);
    }
    for (const resource of resources) {
      (resource as Material).addEventListener("dispose", released);
    }

    engine.dispose();
    engine.dispose();
    engine.render(renderSnapshot(createWorldSnapshot()), 0);

    expect(released).toHaveBeenCalledTimes(resources.size);
    expect(renderer.dispose).toHaveBeenCalledTimes(1);
    expect(disposer).toHaveBeenCalledTimes(1);
    expect(renderer.render).not.toHaveBeenCalled();
    expect(engine.scene.children).toHaveLength(0);
  });
});
