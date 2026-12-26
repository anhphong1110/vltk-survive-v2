import { describe, expect, test } from "vitest";
import { rollEliteAffixes } from "../../src/sim/affixes.ts";
import { ACTION } from "../../src/sim/enemies/profile.ts";
import { registerZone34Content } from "../../src/sim/index.ts";
import {
  countsAsHit,
  createArena,
  ofType,
  type Arena,
  type ArenaOptions,
} from "./zone12.harness.ts";

function arenaFor(options: ArenaOptions = {}) {
  return createArena({
    wave: 26,
    register: registerZone34Content,
    ...options,
  });
}

function strike(arena: Arena, uid: number, damage: number): number {
  const slot = arena.slotOf(uid);
  const before = arena.rt.enemies.hp[slot]!;
  arena.rt.strikeCircle(arena.xOf(uid), arena.zOf(uid), 1, {
    skillId: "lienLoi",
    element: "tho",
    tags: [],
    damage,
    aoeRadius: null,
  });
  return before - arena.rt.enemies.hp[slot]!;
}

describe("hoaBinh bomber", () => {
  test("explodes into a burning oil pool that ticks and expires", () => {
    const arena = arenaFor();
    const uid = arena.spawn("enemy:hoaBinh", 60);
    const slot = arena.slotOf(uid);
    const damage = arena.rt.enemies.damage[slot]!;
    const bystander = arena.spawn("enemy:voNhan", -900);
    arena.rt.stunEnemy(arena.slotOf(bystander), 100);

    arena.runUntil(() => !arena.alive(uid));

    const { fields } = arena.rt;
    expect(fields.count).toBe(1);
    expect(fields.buffer.radius[0]).toBe(85);
    expect(fields.durationSeconds[0]).toBeCloseTo(2.5);
    expect(fields.tickSeconds[0]).toBeCloseTo(0.5);
    expect(fields.damage[0]).toBeCloseTo(damage * 0.25, 3);

    arena.seconds(0.4);
    const burns = ofType(arena.seconds(2), "heroDamaged");
    expect(burns.length).toBeGreaterThanOrEqual(3);
    arena.seconds(0.2);
    expect(fields.count).toBe(0);
    expect(countsAsHit(arena.seconds(1))).toBe(0);
  });

  test("leaves no oil when killed before detonating", () => {
    const arena = arenaFor();
    const uid = arena.spawn("enemy:hoaBinh", 60);
    arena.seconds(0.3);

    strike(arena, uid, 1e9);
    const events = arena.seconds(1);

    expect(arena.rt.fields.count).toBe(0);
    expect(countsAsHit(events)).toBe(0);
  });

  test("never draws the phanTach affix", () => {
    const arena = arenaFor({ morphology: "elite", affixPool: ["phanTach"] });
    const slot = arena.slotOf(arena.spawn("enemy:hoaBinh", 300));

    rollEliteAffixes(arena.rt, slot);

    expect(arena.rt.enemies.buffer.affixMask[slot]).toBe(0);
  });
});

describe("tuyetLang chaser", () => {
  test("backs away after its pounce", () => {
    const arena = arenaFor();
    const uid = arena.spawn("enemy:tuyetLang", 100);
    const slot = arena.slotOf(uid);
    arena.runUntil(
      () => arena.rt.enemies.behaviorState[slot] === ACTION.retreat,
    );
    const near = Math.abs(arena.xOf(uid));

    arena.seconds(0.8);

    expect(Math.abs(arena.xOf(uid))).toBeGreaterThan(near + 40);
  });
});

describe("thuongBang charger", () => {
  test("loses its charge when stunned during the wind-up", () => {
    const arena = arenaFor();
    const uid = arena.spawn("enemy:thuongBang", 250);
    arena.runUntil(() => arena.rt.telegraphs.count > 0);

    arena.rt.stunEnemy(arena.slotOf(uid), 0.3);
    arena.run(1);
    const events = arena.seconds(1);

    expect(ofType(events, "telegraphResolved")).toEqual([]);
    expect(arena.xOf(uid)).toBeGreaterThan(150);
    expect(countsAsHit(events)).toBe(0);
  });
});

describe("hanVu caster", () => {
  test("drops three staggered ice pillars on the moving hero", () => {
    const arena = arenaFor();
    arena.spawn("enemy:hanVu", 340);
    const marks: number[] = [];
    let step = 0;

    for (let tick = 0; tick < 60; tick += 1) {
      step += 1;
      arena.moveHero(0, step * 3);
      for (const event of ofType(arena.run(1), "telegraphStarted")) {
        marks.push(event.z);
      }
    }

    expect(marks).toHaveLength(3);
    expect(new Set(marks).size).toBe(3);
  });
});

describe("thachMon guardian", () => {
  test("halves damage taken while its gate is closed", () => {
    const arena = arenaFor();
    const uid = arena.spawn("enemy:thachMon", 200);
    arena.run(1);
    const exposed = strike(arena, uid, 1000);
    const slot = arena.slotOf(uid);
    arena.runUntil(() => arena.rt.enemies.guardSeconds[slot]! > 0);

    arena.run(1);

    expect(strike(arena, uid, 1000) / exposed).toBeCloseTo(0.5);
  });
});

describe("voNhan ranged", () => {
  test("throws a three-stone fan", () => {
    const arena = arenaFor();
    arena.spawn("enemy:voNhan", 330);

    arena.runUntil(() => arena.rt.projectiles.count > 0);

    expect(arena.rt.projectiles.count).toBe(3);
  });
});

describe("zone 3-4 waves", () => {
  test.each([16, 19, 24, 29])("spawns natural enemies on wave %i", (wave) => {
    const arena = arenaFor({ wave });
    arena.rt.spawnPlan.spawned = 0;

    arena.seconds(20);

    expect(arena.rt.enemies.count).toBeGreaterThan(0);
  });
});
