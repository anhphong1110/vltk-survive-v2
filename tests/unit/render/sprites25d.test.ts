import { Matrix4, Vector3 } from "three";
import type { PlaneGeometry, ShaderMaterial } from "three";
import { describe, expect, test, vi } from "vitest";
import {
  createWorldSnapshot,
  ENTITY_FLAGS,
  suToWorldUnits,
} from "../../../src/contracts/index.ts";
import type { SimEvent } from "../../../src/contracts/index.ts";
import { RenderEngine } from "../../../src/render/index.ts";
import { showCombatEffect } from "../../../src/render/loop/combatEffects.ts";
import {
  PLAYER_BORDER_OPACITY_CAP,
  PLAYER_FILL_OPACITY_CAP,
} from "../../../src/render/shaders/groundMarker.ts";
import {
  RING_RADIUS_IN_QUAD,
  RING_STYLE_ATTRIBUTE,
} from "../../../src/render/shaders/blobShadow.ts";
import { RING_STYLE } from "../../../src/render/instancing/shadowBatch.ts";
import {
  FLIPBOOK_MS,
  REDUCED_FLIPBOOK_MS,
} from "../../../src/render/instancing/vfxFlipbookBatch.ts";
import { createSpriteGeometry } from "../../../src/render/sprites/spriteBatch.ts";
import {
  facingSector,
  SECTOR_DIRECTION,
  SECTOR_FLIP,
  SPRITE_DIRECTIONS,
} from "../../../src/render/sprites/spriteDirections.ts";
import {
  DEFAULT_FLIPBOOK_SHEETS,
  flipbookFrameUv,
} from "../../../src/render/vfx/flipbookFrames.ts";
import manifest from "../../../public/assets/vfx/eteru_tho_flipbook.json";
import { HERO_RADIUS_SU } from "../../../src/sim/systems/heroSystem.ts";
import { createWorstCaseWorld, renderSnapshot } from "../render.fixtures.ts";

function spriteFacing(worldX: number, worldZ: number) {
  const sector = facingSector(Math.atan2(worldZ, worldX));
  return [SPRITE_DIRECTIONS[SECTOR_DIRECTION[sector]!], SECTOR_FLIP[sector]];
}

function drawnRingRadius(engine: RenderEngine, index: number): number {
  const matrix = new Matrix4();
  engine.mobs.shadows.batch.mesh.getMatrixAt(index, matrix);
  const scale = new Vector3().setFromMatrixScale(matrix);
  return (scale.x / 2) * RING_RADIUS_IN_QUAD;
}

describe("2.5D sprites", () => {
  test("maps eight facings onto five drawn directions plus mirroring", () => {
    const towardsCamera = spriteFacing(1, 1);
    const screenRight = spriteFacing(1, -1);
    const screenLeft = spriteFacing(-1, 1);
    const away = spriteFacing(-1, -1);

    expect([towardsCamera, away]).toEqual([
      ["S", 0],
      ["N", 0],
    ]);
    expect([screenRight, screenLeft]).toEqual([
      ["E", 0],
      ["E", 1],
    ]);
    expect([spriteFacing(1, 0), spriteFacing(0, 1)]).toEqual([
      ["SE", 0],
      ["SE", 1],
    ]);
    expect([spriteFacing(0, -1), spriteFacing(-1, 0)]).toEqual([
      ["NE", 0],
      ["NE", 1],
    ]);
  });

  test("pivots the billboard quad on the feet", () => {
    const geometry: PlaneGeometry = createSpriteGeometry();
    geometry.computeBoundingBox();

    expect(geometry.boundingBox!.min.y).toBeCloseTo(-0.12);
    expect(geometry.boundingBox!.max.y).toBeCloseTo(0.88);
    expect(geometry.boundingBox!.min.x).toBeCloseTo(-0.5);
  });

  test("draws foot rings at the hitbox radius and shrinks split minions", () => {
    const world = createWorldSnapshot();
    world.enemies.count = 2;
    world.enemies.radius.set([20, 12]);
    world.enemies.flags.set([ENTITY_FLAGS.elite, 0]);
    const engine = new RenderEngine();

    engine.render(renderSnapshot(world), 0);

    const { shadows, enemies } = engine.mobs;
    const styles =
      shadows.batch.mesh.geometry.getAttribute(RING_STYLE_ATTRIBUTE);
    expect([styles.getX(0), styles.getX(1), styles.getX(2)]).toEqual([
      RING_STYLE.hero,
      RING_STYLE.elite,
      RING_STYLE.none,
    ]);
    expect(drawnRingRadius(engine, 0)).toBeCloseTo(
      suToWorldUnits(HERO_RADIUS_SU),
    );
    expect(drawnRingRadius(engine, 1)).toBeCloseTo(suToWorldUnits(20));
    expect(enemies.spriteSizes[1]).toBeCloseTo(1.4 * 0.75);
  });

  test("keeps the worst-case frame within 28 draw calls", () => {
    const engine = new RenderEngine();
    engine.spawnBurst(0, 0, 50, 0, 0);
    engine.spawnFlipbook("lienLoi", 0, 0, 40, 0);
    engine.chainHit(100, 0, 0, 0, 1, 0);

    engine.render(renderSnapshot(createWorstCaseWorld()), 10);

    expect(engine.perf.sample().drawCalls).toBeLessThanOrEqual(28);
  });

  test("keeps player fields translucent", () => {
    const material = new RenderEngine().mobs.playerFields.batch.mesh
      .material as ShaderMaterial;

    expect(material.uniforms.uFillCap!.value).toBe(PLAYER_FILL_OPACITY_CAP);
    expect(material.uniforms.uBorderCap!.value).toBe(PLAYER_BORDER_OPACITY_CAP);
  });
});

describe("Eteru flipbooks", () => {
  test("plays the zone flipbook where the zone lands", () => {
    const engine = new RenderEngine();
    const spawned = vi.spyOn(engine, "spawnFlipbook");

    showCombatEffect(
      engine,
      createWorldSnapshot(),
      { activeSkills: [] },
      {
        type: "skillPhaseStarted",
        tick: 0,
        skillId: "tranPhu",
        phase: "active",
        x: 0,
        z: 0,
        targetX: 200,
        targetZ: -100,
        range: 300,
        radiusScale: 1,
        facingRadians: 0,
        coneHalfAngleRadians: 0,
      } as SimEvent,
      0,
    );

    expect(spawned).toHaveBeenCalledWith("tranPhu", 200, -100, 85, 0);
  });

  test("walks the 4x4 sheet from its top row", () => {
    const uv = new Float32Array(4);
    const at = (frame: number) => {
      flipbookFrameUv(DEFAULT_FLIPBOOK_SHEETS.lienLoi, frame, uv, 0);
      return [...uv];
    };

    expect(at(0)).toEqual([0, 0.875, 0.125, 0.125]);
    expect(at(5)).toEqual([0.125, 0.75, 0.125, 0.125]);
    expect(at(15)).toEqual([0.375, 0.5, 0.125, 0.125]);
  });

  test("agrees with the shipped manifest", () => {
    expect(manifest.skills).toMatchObject(DEFAULT_FLIPBOOK_SHEETS);
  });

  test("expires within the motion limits", () => {
    for (const [reduced, lifetime] of [
      [false, FLIPBOOK_MS],
      [true, REDUCED_FLIPBOOK_MS],
    ] as const) {
      const { flipbooks } = new RenderEngine().mobs;
      flipbooks.reducedMotion = reduced;
      flipbooks.spawn("loiTrong", 0, 0, 100, 0);

      flipbooks.update(lifetime - 1);
      expect(flipbooks.batch.mesh.count).toBe(1);
      flipbooks.update(lifetime);
      expect(flipbooks.batch.mesh.count).toBe(0);
    }
  });
});
