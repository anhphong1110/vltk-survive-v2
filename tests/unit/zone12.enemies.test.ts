import { describe, expect, test } from "vitest";
import {
  ENTITY_FLAGS,
  MAX_ACTIVE_PROJECTILES,
  PICKUP_KINDS,
  type SimEvent,
} from "../../src/contracts/index.ts";
import { HOSTILE_PROJECTILE_BUDGET } from "../../src/sim/index.ts";
import { pullToward } from "../../src/sim/skills/hits.ts";
import {
  countsAsHit,
  createArena,
  ofType,
  type Arena,
} from "./zone12.harness.ts";

function droppedXp(arena: Arena, events: readonly SimEvent[]): number {
  const { count, buffer } = arena.rt.pickups;
  let total = 0;
  for (let slot = 0; slot < count; slot += 1) {
    if (PICKUP_KINDS[buffer.pickupKindIndex[slot]!] !== "xp") continue;
    total += arena.rt.pickups.amount[slot]!;
  }
  for (const event of ofType(events, "pickupCollected")) {
    if (event.kind === "xp") total += event.amount;
  }
  return total;
}

function chargeWhile(arena: Arena, uid: number, disturb: () => void) {
  const slot = arena.slotOf(uid);
  const events = arena.run(1);
  let drift = 0;
  for (let tick = 0; arena.rt.enemies.stunSeconds[slot] === 0; tick += 1) {
    expect(tick).toBeLessThan(180);
    disturb();
    events.push(...arena.run(1));
    if (arena.rt.enemies.stunSeconds[slot] === 0) {
      drift = Math.max(drift, Math.abs(arena.zOf(uid)));
    }
  }
  const hits = ofType(events, "heroDamaged").filter(
    (event) => event.sourceUid === uid,
  );
  return { drift, hits: hits.length };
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

  test("does not hit past the end of its telegraphed line", () => {
    const arena = createArena({ wave: 3 });
    const uid = arena.spawn("enemy:thietGiac", 200);
    arena.run(1);
    arena.moveHero(-85);

    const { hits } = chargeWhile(arena, uid, () => {});

    expect(arena.xOf(uid)).toBeCloseTo(-60, 0);
    expect(hits).toBe(0);
  });

  test("holds its line inside a tight crowd", () => {
    const arena = createArena({ wave: 3 });
    const uid = arena.spawn("enemy:thietGiac", 200);
    const crowd = Array.from({ length: 6 }, () =>
      arena.spawn("enemy:cuocPhi", 200, 6),
    );
    for (const other of crowd) arena.rt.stunEnemy(arena.slotOf(other), 1e4);
    const { x, z } = arena.rt.enemies.buffer;

    const charge = chargeWhile(arena, uid, () => {
      for (const other of crowd) {
        x[arena.slotOf(other)] = arena.xOf(uid);
        z[arena.slotOf(other)] = arena.zOf(uid) + 6;
      }
    });

    expect(charge.drift).toBeCloseTo(0, 3);
    expect(charge.hits).toBe(1);
  });

  test("holds its line against a pull", () => {
    const arena = createArena({ wave: 3 });
    const uid = arena.spawn("enemy:thietGiac", 200);

    const charge = chargeWhile(arena, uid, () => {
      pullToward(arena.rt, arena.slotOf(uid), arena.xOf(uid), 500, 300);
    });

    expect(charge.drift).toBeCloseTo(0, 3);
    expect(charge.hits).toBe(1);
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
    events.push(...arena.seconds(1));
    expect(droppedXp(arena, events)).toBe(0);
  });

  test("drops its XP when killed before detonating", () => {
    const arena = createArena({ wave: 8 });
    const uid = arena.spawn("enemy:dangDong", 50);
    arena.seconds(0.5);

    strike(arena, uid, 1e9);
    const events = arena.seconds(1);

    expect(droppedXp(arena, events)).toBe(5);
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
    expect(ticks[0]!.amount / impact!.amount).toBeCloseTo(0.15 / 0.42);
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
