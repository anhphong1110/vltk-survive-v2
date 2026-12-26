import { describe, expect, test } from "vitest";
import type { SimEvent } from "../../src/contracts/index.ts";
import { B12_BOSSES } from "../../src/data/index.ts";
import { MAX_LIVING_SUMMONS } from "../../src/sim/index.ts";
import {
  countsAsHit,
  createArena,
  ofType,
  type Arena,
} from "./zone12.harness.ts";

interface Mark {
  readonly tick: number;
  readonly extents: string;
  readonly x: number;
  readonly z: number;
}

const SWEEP = "190/0.7";
const FISSURE = "420/30";
const SLAM = "150/0";
const LANTERN = "75/0";
const FAN = "360/0.45";
const HALO = "110/260";
const CALL = "40/0";

function recordMarks(
  arena: Arena,
  seconds: number,
  eachTick: () => void = () => {},
): Mark[] {
  const marks: Mark[] = [];
  const { buffer } = arena.rt.telegraphs;
  for (let tick = 0; tick < Math.round(seconds * 60); tick += 1) {
    eachTick();
    for (const event of ofType(arena.run(1), "telegraphStarted")) {
      const slot = buffer.uid
        .subarray(0, arena.rt.telegraphs.count)
        .indexOf(event.telegraphUid);
      const extentA = Math.round(buffer.extentA[slot]!);
      const extentB = Number(buffer.extentB[slot]!.toFixed(2));
      const extents = `${extentA}/${extentB}`;
      marks.push({ tick, extents, x: event.x, z: event.z });
    }
  }
  return marks;
}

function extentsOf(marks: readonly Mark[]): string[] {
  return [...new Set(marks.map(({ extents }) => extents))].sort();
}

function woundTo(arena: Arena, uid: number, ratio: number): void {
  const slot = arena.slotOf(uid);
  const { enemies } = arena.rt;
  enemies.hp[slot] = enemies.maxHp[slot]! * ratio;
  enemies.buffer.hpRatio[slot] = ratio;
}

function createLancer(x: number) {
  const arena = createArena({ wave: 5, morphology: "boss" });
  return { arena, uid: arena.spawn("traiChuHacLam", x) };
}

function createLantern(x: number, seed = 1) {
  const arena = createArena({ wave: 10, morphology: "boss", seed });
  return { arena, uid: arena.spawn("hongDangNuongTu", x) };
}

function minionSlots(arena: Arena): number[] {
  const { enemies } = arena.rt;
  const slots = Array.from({ length: enemies.count }, (_, slot) => slot);
  return slots.filter(
    (slot) => enemies.summonerUid[slot] !== 0 && enemies.hp[slot]! > 0,
  );
}

function freezeMinions(arena: Arena): void {
  for (const slot of minionSlots(arena)) arena.rt.stunEnemy(slot, 1e4);
}

describe("traiChuHacLam", () => {
  test("picks in attackIds order among attacks in range", () => {
    expect(recordMarks(createLancer(400).arena, 0.1)).toMatchObject([
      { extents: FISSURE, x: 400 },
    ]);
    const marks = recordMarks(createLancer(120).arena, 3);
    expect(marks.map(({ extents }) => extents)).toEqual([SWEEP, FISSURE]);
  });

  test("cancels a telegraph expiring on the tick a skill ends the phase", () => {
    const probe = createLancer(150).arena;
    let resolveTick = 1;
    while (ofType(probe.run(1), "telegraphResolved").length === 0) {
      resolveTick += 1;
    }
    const { arena, uid } = createLancer(150);
    arena.run(resolveTick - 1);
    woundTo(arena, uid, 0.501);
    const { rt } = arena;
    Object.assign(rt.fieldRequest, {
      x: arena.xOf(uid),
      z: arena.zOf(uid),
      radius: 10,
      durationSeconds: 1,
      tickSeconds: 1,
      damage: rt.enemies.maxHp[arena.slotOf(uid)]! * 0.05,
      followHero: false,
    });
    rt.spawnField({
      skillId: "lienLoi",
      element: "tho",
      tags: [],
      damage: 0,
      aoeRadius: null,
    });

    const events = arena.run(1);

    expect(ofType(events, "bossPhaseChanged")).toHaveLength(1);
    expect(ofType(events, "telegraphResolved")).toEqual([]);
    expect(countsAsHit(events)).toBe(0);
    expect(rt.telegraphs.count).toBe(0);
  });

  test("keeps the ground slam for the second phase", () => {
    const { arena, uid } = createLancer(120);
    expect(extentsOf(recordMarks(arena, 12))).toEqual([SWEEP, FISSURE]);

    woundTo(arena, uid, 0.5);
    const events = arena.run(1);
    expect(ofType(events, "bossPhaseChanged")).toMatchObject([
      { bossId: "traiChuHacLam", phaseIndex: 1, element: "tho" },
    ]);
    expect(extentsOf(recordMarks(arena, 12))).toEqual([SLAM, SWEEP, FISSURE]);
  });

  test("cancels the wind-up and pauses while changing phase", () => {
    const { arena, uid } = createLancer(400);
    const slot = arena.slotOf(uid);
    const speed = arena.rt.enemies.speed[slot]!;
    arena.seconds(0.5);
    expect(arena.rt.telegraphs.count).toBe(1);

    woundTo(arena, uid, 0.4);
    arena.run(1);

    expect(arena.rt.telegraphs.count).toBe(0);
    expect(arena.rt.enemies.speed[slot]).toBeCloseTo(speed * 1.15);
    expect(recordMarks(arena, 1.1)).toEqual([]);
    expect(recordMarks(arena, 6).length).toBeGreaterThan(0);
  });

  test("damages a hero standing in its telegraphs", () => {
    const { arena, uid } = createLancer(150);

    const events = arena.seconds(1.2);

    expect(ofType(events, "heroDamaged")[0]!.sourceUid).toBe(uid);
    expect(countsAsHit(events)).toBe(1);
  });
});

describe("hongDangNuongTu", () => {
  test("drops three staggered lanterns where the hero walks", () => {
    const { arena } = createLantern(400);
    let step = 0;

    const marks = recordMarks(arena, 0.6, () => {
      step += 1;
      arena.moveHero(0, step * 4);
    });

    expect(marks.map(({ extents }) => extents)).toEqual([
      LANTERN,
      LANTERN,
      LANTERN,
    ]);
    expect(marks[1]!.tick - marks[0]!.tick).toBeGreaterThanOrEqual(15);
    expect(marks[2]!.tick - marks[1]!.tick).toBeGreaterThanOrEqual(15);
    expect(new Set(marks.map(({ z }) => z)).size).toBe(3);
    arena.seconds(0.9);
    expect(arena.rt.fields.count).toBe(3);
  });

  test("throws a five-shot fire fan", () => {
    const { arena } = createLantern(300);

    arena.runUntil(() => arena.rt.projectiles.count > 0);

    expect(arena.rt.projectiles.count).toBe(5);
    expect(Array.from(arena.rt.projectiles.passive.subarray(0, 5))).toEqual([
      0, 0, 0, 0, 0,
    ]);
  });

  test("throws the fire fan 12% faster and 12% more often", () => {
    const quatLua = B12_BOSSES.find(
      ({ id }) => id === "hongDangNuongTu",
    )!.attacks.find(({ id }) => id === "quatLua")!;

    expect(quatLua.cooldownSeconds).toBeCloseTo(3.4 / 1.12, 10);
    if (quatLua.delivery.kind !== "projectiles") {
      throw new Error("Expected a projectile attack");
    }
    expect(quatLua.delivery.speed).toBeCloseTo(360 * 1.12, 10);
  });

  test("uses every attack after the threshold", () => {
    const { arena, uid } = createLantern(200);
    expect(extentsOf(recordMarks(arena, 12))).toEqual([FAN, LANTERN]);

    woundTo(arena, uid, 0.45);
    const events = arena.run(1);
    expect(ofType(events, "bossPhaseChanged")).toMatchObject([
      { bossId: "hongDangNuongTu", phaseIndex: 1, element: "hoa" },
    ]);

    const marks = recordMarks(arena, 20, () => freezeMinions(arena));

    expect(extentsOf(marks)).toEqual([HALO, FAN, CALL, LANTERN].sort());
  });

  test("keeps at most six summoned lantern children", () => {
    const { arena, uid } = createLantern(200);
    woundTo(arena, uid, 0.45);

    let peak = 0;
    recordMarks(arena, 45, () => {
      freezeMinions(arena);
      peak = Math.max(peak, minionSlots(arena).length);
    });

    expect(peak).toBe(MAX_LIVING_SUMMONS);
    const { enemies } = arena.rt;
    const [first] = minionSlots(arena) as [number];
    expect(enemies.maxHp[first]).toBeCloseTo(
      enemies.maxHp[arena.slotOf(uid)]! * 0.006,
    );
    expect(enemies.xpReward[first]).toBe(0);
    expect(enemies.countsTowardWave[first]).toBe(0);

    for (const slot of minionSlots(arena)) enemies.hp[slot] = 0;
    expect(
      recordMarks(arena, 20).map(({ extents }) => extents),
    ).toContain(CALL);
  });

  test("replays identically from the same seed", () => {
    const replay = (seed: number) => {
      const { arena, uid } = createLantern(200, seed);
      woundTo(arena, uid, 0.45);
      const events: SimEvent[] = arena.seconds(30);
      return {
        events,
        snapshot: structuredClone(arena.sim.snapshot),
        rng: arena.sim.combatRng(),
      };
    };

    const first = replay(7);

    expect(ofType(first.events, "enemySpawned").length).toBeGreaterThan(1);
    expect(replay(7)).toEqual(first);
    expect(replay(8).rng).not.toEqual(first.rng);
  });
});
