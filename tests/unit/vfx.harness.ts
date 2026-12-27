import { Color, Matrix4, Quaternion, Vector3 } from "three";
import {
  createWorldSnapshot,
  ENTITY_FLAGS,
} from "../../src/contracts/index.ts";
import type {
  ActiveSkillId,
  SettingsSave,
  SimEvent,
  SkillId,
  WorldSnapshot,
} from "../../src/contracts/index.ts";
import type { InstanceBatch, RenderEngine } from "../../src/render/index.ts";
import { showCombatEffect } from "../../src/render/loop/combatEffects.ts";
import { createGearArena, seconds } from "./legendary.harness.ts";
import { renderSnapshot } from "./render.fixtures.ts";

export function transform(batch: InstanceBatch, index: number) {
  const matrix = new Matrix4();
  batch.mesh.getMatrixAt(index, matrix);
  const position = new Vector3();
  const scale = new Vector3();
  matrix.decompose(position, new Quaternion(), scale);
  return { position, scale };
}

export function attribute(batch: InstanceBatch, name: string, index: number) {
  const { array, itemSize } = batch.mesh.geometry.getAttribute(name);
  return Array.from(
    { length: itemSize },
    (_, component) => array[index * itemSize + component]!,
  );
}

export function hexOf(rgb: readonly number[]): string {
  return `#${new Color().fromArray(rgb).getHexString().toUpperCase()}`;
}

export function damaged(
  overrides: Partial<Extract<SimEvent, { type: "enemyDamaged" }>> = {},
): SimEvent {
  return {
    type: "enemyDamaged",
    enemyUid: 1,
    amount: 10,
    critical: false,
    element: "tho",
    skillId: "loiTrong",
    x: 100,
    z: 0,
    ...overrides,
  };
}

export function castEvent(
  skillId: SkillId,
  overrides: Partial<Extract<SimEvent, { type: "skillPhaseStarted" }>> = {},
): SimEvent {
  return {
    type: "skillPhaseStarted",
    skillId,
    phase: "active",
    x: 0,
    z: 0,
    facingRadians: 0,
    targetX: 0,
    targetZ: 0,
    radiusScale: 1,
    coneHalfAngleRadians: 0,
    range: 0,
    ...overrides,
  };
}

export function show(
  engine: RenderEngine,
  event: SimEvent,
  world: WorldSnapshot = createWorldSnapshot(),
  nowMs = 0,
  quality?: SettingsSave["graphicsQuality"],
) {
  showCombatEffect(
    engine,
    world,
    { activeSkills: [] },
    event,
    nowMs,
    quality,
  );
}

export function draw(
  engine: RenderEngine,
  nowMs: number,
  world: WorldSnapshot = createWorldSnapshot(),
) {
  engine.render(renderSnapshot(world), nowMs);
}

export function addEnemies(
  world: WorldSnapshot,
  positions: readonly number[],
) {
  const { enemies } = world;
  enemies.count = positions.length;
  positions.forEach((x, index) => {
    enemies.uid[index] = index + 1;
    enemies.x[index] = enemies.previousX[index] = x;
    enemies.radius[index] = 20;
    enemies.flags[index] = ENTITY_FLAGS.elite;
  });
  return enemies;
}

export function simHitboxRadius(id: ActiveSkillId, school?: "lietHoa") {
  const arena = createGearArena({ school, actives: [id] });
  const { x, z } = arena.sim.snapshot.hero;
  arena.spawn(x + 120, z);
  let radius = 0;
  for (let tick = 0; tick < seconds(2); tick += 1) {
    arena.run(1);
    const { projectiles, fields } = arena.sim.snapshot;
    for (let index = 0; index < projectiles.count; index += 1) {
      if (projectiles.hostile[index] === 1) continue;
      radius = Math.max(radius, projectiles.radius[index]!);
    }
    for (let index = 0; index < fields.count; index += 1) {
      if (fields.hostile[index] === 1) continue;
      radius = Math.max(radius, fields.radius[index]!);
    }
  }
  return radius;
}
