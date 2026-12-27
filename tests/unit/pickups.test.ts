import { describe, expect, test } from "vitest";
import {
  createWorldSnapshot,
  GEAR_RARITIES,
  PERFORMANCE_TARGETS,
  PICKUP_KINDS,
} from "../../src/contracts/index.ts";
import type { PickupKind, WorldSnapshot } from "../../src/contracts/index.ts";
import { RenderEngine } from "../../src/render/index.ts";
import { PickupPool } from "../../src/sim/pools/pickupPool.ts";
import { createGearArena } from "./legendary.harness.ts";
import { draw, hexOf } from "./vfx.harness.ts";

const GEAR = PICKUP_KINDS.indexOf("gear");
const RARITY_COLORS = ["#B7C4CC", "#73B9FF", "#FFD05B", "#E0A0FF"];

function createPool() {
  const { pickups } = createWorldSnapshot();
  return { pool: new PickupPool(pickups), buffer: pickups };
}

function worldWith(
  drops: readonly (readonly [PickupKind, number])[],
): WorldSnapshot {
  const world = createWorldSnapshot();
  const pool = new PickupPool(world.pickups);
  drops.forEach(([kind, rarityIndex], index) => {
    pool.drop(PICKUP_KINDS.indexOf(kind), index * 100, 0, 1, rarityIndex);
  });
  return world;
}

const EVERY_STYLE = [
  ["xp", 0],
  ["gold", 0],
  ["gear", 0],
  ["gear", 1],
  ["gear", 2],
  ["gear", 3],
] as const;

function renderStyles(world: WorldSnapshot) {
  const engine = new RenderEngine();
  draw(engine, 0, world);
  return engine;
}

describe("PickupBuffer.rarityIndex", () => {
  test("defaults xp and gold to 0 and stores the gear rarity", () => {
    const { pool, buffer } = createPool();
    pool.drop(PICKUP_KINDS.indexOf("xp"), 0, 0, 5);
    pool.drop(PICKUP_KINDS.indexOf("gold"), 0, 0, 5);
    pool.drop(GEAR, 0, 0, 1, 2);

    expect(Array.from(buffer.rarityIndex.slice(0, 3))).toEqual([0, 0, 2]);
  });

  test("moves the rarity with its row and resets it on reuse", () => {
    const { pool, buffer } = createPool();
    pool.drop(GEAR, 0, 0, 1, 1);
    pool.drop(GEAR, 0, 0, 1, 3);
    pool.removeAt(0);

    expect(buffer.rarityIndex[0]).toBe(3);
    pool.drop(PICKUP_KINDS.indexOf("xp"), 0, 0, 5);
    expect(buffer.rarityIndex[1]).toBe(0);
  });

  test("merges overflow only into the same kind and rarity", () => {
    const { pool, buffer } = createPool();
    pool.drop(GEAR, 0, 0, 1, 1);
    pool.drop(GEAR, 0, 0, 1, 2);
    while (buffer.count < buffer.capacity) pool.drop(0, 0, 0, 1);

    pool.drop(GEAR, 0, 0, 1, 2);
    pool.drop(GEAR, 0, 0, 1, 3);

    expect(buffer.count).toBe(buffer.capacity);
    expect([pool.amount[0], pool.amount[1]]).toEqual([1, 2]);
  });

  test("reports the rarity when the hero collects a pickup", () => {
    const arena = createGearArena();
    const { x, z } = arena.sim.snapshot.hero;
    arena.rt.pickups.drop(GEAR, x, z, 1, 3);
    arena.rt.pickups.drop(PICKUP_KINDS.indexOf("gold"), x, z, 4);

    const collected = arena
      .run(1)
      .flatMap(({ event }) =>
        event.type === "pickupCollected"
          ? [[event.kind, event.rarityIndex]]
          : [],
      );

    expect(collected).toHaveLength(2);
    expect(collected).toContainEqual(["gear", 3]);
    expect(collected).toContainEqual(["gold", 0]);
  });
});

describe("PickupBatch rarity markers", () => {
  test("keeps xp and gold markers apart from common gear", () => {
    const engine = renderStyles(
      worldWith([
        ["xp", 0],
        ["gold", 0],
        ["gold", 0],
        ["gear", 0],
        ["gear", 3],
        ["gear", 3],
        ["gear", 3],
      ]),
    );
    const counts = engine.mobs.pickups.markers.map(
      (marker) => marker.mesh.count,
    );

    expect(counts).toEqual([1, 2, 1, 0, 0, 3]);
  });

  test("colours each gear marker and gem by rarity", () => {
    const engine = renderStyles(worldWith(EVERY_STYLE));
    const { batch, markers } = engine.mobs.pickups;
    const gearMarkers = markers.slice(GEAR);
    const gemColors = batch.mesh.instanceColor!.array;

    expect(gearMarkers).toHaveLength(GEAR_RARITIES.length);
    gearMarkers.forEach((marker, rarityIndex) => {
      const colors = marker.mesh.geometry.getAttribute("color").array;
      const hexes = new Set<string>();
      for (let offset = 0; offset < colors.length; offset += 3) {
        hexes.add(hexOf(Array.from(colors.slice(offset, offset + 3))));
      }
      const gem = (GEAR + rarityIndex) * 3;

      expect(hexes).toContain(RARITY_COLORS[rarityIndex]);
      expect(hexes.size).toBe(2);
      expect(hexOf(Array.from(gemColors.slice(gem, gem + 3)))).toBe(
        RARITY_COLORS[rarityIndex],
      );
    });
  });

  test("gives every marker its own silhouette", () => {
    const engine = renderStyles(worldWith(EVERY_STYLE));
    const vertexCounts = engine.mobs.pickups.markers.map(
      (marker) => marker.mesh.geometry.getAttribute("position").count,
    );

    expect(new Set(vertexCounts).size).toBe(vertexCounts.length);
  });

  test("instances a full pickup buffer in one call per style", () => {
    const empty = renderStyles(createWorldSnapshot());
    const full = renderStyles(
      worldWith(
        Array.from({ length: 256 }, (_, index) => EVERY_STYLE[index % 6]!),
      ),
    );
    const added =
      full.perf.sample().drawCalls - empty.perf.sample().drawCalls;

    expect(added).toBe(EVERY_STYLE.length + 1);
    expect(full.perf.sample().drawCalls).toBeLessThanOrEqual(
      PERFORMANCE_TARGETS.maxDrawCalls,
    );
  });
});
