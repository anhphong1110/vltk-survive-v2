import { describe, expect, test } from "vitest";
import {
  ENTITY_FLAGS,
  MAX_ACTIVE_PROJECTILES,
} from "../../src/contracts/index.ts";
import { HOSTILE_PROJECTILE_BUDGET } from "../../src/sim/index.ts";
import {
  countsAsHit,
  createArena,
  ofType,
  type Arena,
} from "./zone12.harness.ts";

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

function hostileShots(arena: Arena): number {
  const { count, buffer } = arena.rt.projectiles;
  return buffer.hostile.subarray(0, count).reduce((sum, flag) => sum + flag, 0);
}

describe("cuocPhi chaser", () => {
  test("locks its cone when the wind-up starts", () => {
    const arena = createArena();
    const uid = arena.spawn("enemy:cuocPhi", 40);

    const started = arena.run(1);
    expect(ofType(started, "telegraphStarted")[0]).toMatchObject({
      sourceUid: uid,
      x: 40,
    });
    const [[radius, halfAngle]] = arena.telegraphExtents() as [number[]];
    expect(radius).toBe(60);
    expect(halfAngle).toBeCloseTo(0.7);

    arena.moveHero(80);
    const events = arena.seconds(0.9);

    expect(ofType(events, "telegraphResolved")[0]!.hitHero).toBe(false);
    expect(countsAsHit(events)).toBe(0);
    expect(arena.xOf(uid)).toBe(40);
    expect(Math.abs(arena.rt.enemies.buffer.facingRadians[0]!)).toBeCloseTo(
      Math.PI,
    );
  });

  test("hits a hero that stays inside the cone", () => {
    const arena = createArena();
    arena.spawn("enemy:cuocPhi", 40);

    const events = arena.seconds(0.9);

    expect(ofType(events, "telegraphResolved")[0]!.hitHero).toBe(true);
    expect(countsAsHit(events)).toBe(1);
  });
});

describe("noTruc ranged", () => {
  test("fires a harmful, non-passive projectile and kites away", () => {
    const arena = createArena({ wave: 2 });
    const uid = arena.spawn("enemy:noTruc", 150);

    arena.runUntil(() => arena.rt.projectiles.count > 0);
    expect(arena.rt.projectiles.buffer.hostile[0]).toBe(1);
    expect(arena.rt.projectiles.passive[0]).toBe(0);

    const events = arena.seconds(1.5);

    expect(ofType(events, "heroDamaged")[0]!.sourceUid).toBe(uid);
    expect(arena.xOf(uid)).toBeGreaterThan(200);
  });

  test("never exceeds its share of the projectile pool", () => {
    const arena = createArena({ wave: 2 });
    for (let index = 0; index < 60; index += 1) {
      const angle = (index / 60) * Math.PI * 2;
      arena.spawn(
        "enemy:noTruc",
        Math.cos(angle) * 340,
        Math.sin(angle) * 340,
      );
    }

    let peak = 0;
    for (let tick = 0; tick < 240; tick += 1) {
      arena.run(1);
      peak = Math.max(peak, hostileShots(arena));
    }

    expect(peak).toBe(HOSTILE_PROJECTILE_BUDGET);
    expect(HOSTILE_PROJECTILE_BUDGET).toBeLessThan(MAX_ACTIVE_PROJECTILES);
  });
});

describe("thietGiac charger", () => {
  test("dashes along the locked line, then stands stunned", () => {
    const arena = createArena({ wave: 3 });
    const uid = arena.spawn("enemy:thietGiac", 200);
    const slot = arena.slotOf(uid);

    const events = arena.runUntil(
      () => arena.rt.enemies.stunSeconds[slot]! > 0,
    );

    expect(countsAsHit(events)).toBe(1);
    expect(arena.xOf(uid)).toBeCloseTo(-60, 0);
    const landed = arena.xOf(uid);
    const recovery = arena.seconds(0.7);
    expect(arena.xOf(uid)).toBe(landed);
    expect(countsAsHit(recovery)).toBe(0);
    arena.moveHero(600);
    arena.seconds(1);
    expect(arena.xOf(uid)).toBeGreaterThan(landed);
  });

  test("misses a hero who steps off the line", () => {
    const arena = createArena({ wave: 3 });
    const uid = arena.spawn("enemy:thietGiac", 200);
    arena.run(1);
    arena.moveHero(200, -150);

    const events = arena.seconds(1.5);

    expect(countsAsHit(events)).toBe(0);
    expect(arena.xOf(uid)).toBeCloseTo(-60, 0);
    expect(arena.zOf(uid)).toBeCloseTo(0, 0);
  });

  test("drops the charge when stunned", () => {
    const arena = createArena({ wave: 3 });
    const uid = arena.spawn("enemy:thietGiac", 200);
    arena.seconds(1);

    arena.rt.stunEnemy(arena.slotOf(uid), 0.2);
    arena.run(1);
    const stopped = arena.xOf(uid);
    arena.seconds(0.15);

    expect(stopped).toBeGreaterThan(0);
    expect(arena.xOf(uid)).toBe(stopped);
  });
});

describe("dangDong bomber", () => {
  test("explodes after its telegraph and dies", () => {
    const arena = createArena({ wave: 8 });
    const uid = arena.spawn("enemy:dangDong", 150);

    const events = arena.runUntil(() => !arena.alive(uid));

    expect(ofType(events, "telegraphResolved")[0]!.hitHero).toBe(true);
    expect(countsAsHit(events)).toBe(1);
    expect(ofType(events, "enemyKilled")).toHaveLength(1);
  });

  test("deals no explosion damage when killed first", () => {
    const arena = createArena({ wave: 8 });
    const uid = arena.spawn("enemy:dangDong", 50);
    arena.seconds(0.5);
    expect(arena.rt.telegraphs.count).toBe(1);

    strike(arena, uid, 1e9);
    const events = arena.seconds(1);

    expect(arena.rt.telegraphs.count).toBe(0);
    expect(ofType(events, "telegraphResolved")).toEqual([]);
    expect(countsAsHit(events)).toBe(0);
  });
});

describe("monVe guardian", () => {
  test("reduces damage by 35% and does not attack while shielding", () => {
    const arena = createArena({ wave: 8 });
    const uid = arena.spawn("enemy:monVe", 200);
    arena.run(1);
    const exposed = strike(arena, uid, 1000);
    const slot = arena.slotOf(uid);
    arena.runUntil(() => arena.rt.enemies.guardSeconds[slot]! > 0);

    arena.run(1);
    const guarded = strike(arena, uid, 1000);
    expect(guarded / exposed).toBeCloseTo(0.65);
    expect(
      arena.rt.enemies.buffer.flags[slot]! & ENTITY_FLAGS.shielded,
    ).toBeTruthy();

    arena.moveHero(arena.xOf(uid) - 30);
    const events = arena.seconds(1.8);
    expect(ofType(events, "telegraphStarted")).toEqual([]);
    expect(countsAsHit(events)).toBe(0);

    arena.runUntil(() => arena.rt.telegraphs.count > 0);
    expect(strike(arena, uid, 1000)).toBeCloseTo(exposed);
    expect(arena.telegraphExtents()[0]![0]).toBe(90);
  });
});

describe("tanSu caster", () => {
  test("leaves a ticking poison zone at the marked spot", () => {
    const arena = createArena({ wave: 9 });
    arena.spawn("enemy:tanSu", 320);

    const events = arena.seconds(4);
    const [impact, ...ticks] = ofType(events, "heroDamaged");

    expect(ticks.length).toBeGreaterThanOrEqual(4);
    expect(ticks.length).toBeLessThanOrEqual(5);
    expect(ticks[0]!.amount / impact!.amount).toBeCloseTo(0.25 / 0.9);
    expect(arena.rt.fields.count).toBe(0);
  });

  test("lets the hero walk out of the marked circle", () => {
    const arena = createArena({ wave: 9 });
    arena.spawn("enemy:tanSu", 320);
    arena.run(1);
    arena.moveHero(0, 200);

    const events = arena.seconds(1.5);

    expect(countsAsHit(events)).toBe(0);
    expect(arena.rt.fields.count).toBe(1);
    expect(arena.rt.fields.buffer.x[0]).toBe(0);
    expect(arena.rt.fields.buffer.z[0]).toBe(0);
  });
});
