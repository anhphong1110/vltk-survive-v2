import {
  createWorldSnapshot,
  ELEMENTS,
  ENTITY_FLAGS,
  TELEGRAPH_KINDS,
} from "../../src/contracts/index.ts";
import type {
  RenderSnapshot,
  WorldSnapshot,
} from "../../src/contracts/index.ts";

export function createWorstCaseWorld(): WorldSnapshot {
  const world = createWorldSnapshot();
  const { enemies, projectiles, telegraphs, fields, pickups } = world;

  enemies.count = enemies.capacity;
  for (let index = 0; index < enemies.capacity; index += 1) {
    enemies.uid[index] = index + 1;
    enemies.x[index] = enemies.previousX[index] = index * 10;
    enemies.radius[index] = 15;
    enemies.hpRatio[index] = 1;
    enemies.elementIndex[index] = index % ELEMENTS.length;
    enemies.flags[index] = index === 0 ? ENTITY_FLAGS.boss : 0;
  }

  projectiles.count = projectiles.capacity;
  for (let index = 0; index < projectiles.capacity; index += 1) {
    projectiles.radius[index] = 6;
    projectiles.hostile[index] = index % 2;
  }

  telegraphs.count = telegraphs.capacity;
  for (let index = 0; index < telegraphs.capacity; index += 1) {
    telegraphs.shapeIndex[index] = index % TELEGRAPH_KINDS.length;
    telegraphs.extentA[index] = 100;
    telegraphs.extentB[index] = 150;
    telegraphs.progress[index] = 0.5;
  }

  fields.count = fields.capacity;
  fields.radius.fill(80);
  fields.remainingRatio.fill(1);

  pickups.count = pickups.capacity;
  for (let index = 0; index < pickups.capacity; index += 1) {
    pickups.uid[index] = index;
    pickups.pickupKindIndex[index] = index % 3;
    pickups.rarityIndex[index] = index % 3 === 2 ? index % 4 : 0;
  }

  return world;
}

export function renderSnapshot(
  world: WorldSnapshot,
  interpolation = 1,
): RenderSnapshot {
  return { world, interpolation };
}
