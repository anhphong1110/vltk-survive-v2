import { describe, expect, test } from "vitest";
import { ELEMENTS, type ElementId } from "../../src/contracts/index.ts";
import {
  createHuyenLoiContent,
  createIdleInput,
  createSimulatedGear,
  registerZone34Content,
  Run,
} from "../../src/sim/index.ts";
import type { RuntimeContext } from "../../src/sim/context.ts";
import { createArena, ofType, type Arena } from "./zone12.harness.ts";

const STAGGER_TICKS = 24;

function arenaFor(wave: number) {
  return createArena({
    wave,
    morphology: "boss",
    register: registerZone34Content,
  });
}

function startRun(wave: number) {
  const content = createHuyenLoiContent();
  const run = new Run({
    seed: 1,
    content,
    loadout: createSimulatedGear(content),
    firstWave: wave,
  });
  const rt = (run.sim as unknown as { runtime: RuntimeContext }).runtime;
  const input = createIdleInput();
  const step = () => {
    run.sim.step(input);
    run.sim.drainEvents(() => {});
  };
  step();
  return { rt, step };
}

function elementOf(arena: Arena, uid: number): ElementId {
  const slot = arena.slotOf(uid);
  return ELEMENTS[arena.rt.enemies.buffer.elementIndex[slot]!]!;
}

function woundTo(arena: Arena, uid: number, ratio: number): void {
  const slot = arena.slotOf(uid);
  const { enemies } = arena.rt;
  enemies.hp[slot] = enemies.maxHp[slot]! * ratio;
  enemies.buffer.hpRatio[slot] = ratio;
}

function burst(rt: RuntimeContext, slot: number): void {
  rt.strikeCircle(rt.enemies.buffer.x[slot]!, rt.enemies.buffer.z[slot]!, 1, {
    skillId: "lienLoi",
    element: "tho",
    tags: [],
    damage: 1e9,
    aoeRadius: null,
  });
}

function damageTaken(events: ReturnType<Arena["run"]>): number {
  return ofType(events, "heroDamaged").reduce(
    (sum, event) => sum + event.amount + event.absorbedByShield,
    0,
  );
}

describe("songDaoHuynhDe", () => {
  function spawnBrothers() {
    const arena = arenaFor(15);
    const metal = arena.spawn("songDaoHuynhDe", 200, -80);
    const water = arena.spawn("songDaoHuynhDe", 200, 80);
    return { arena, metal, water };
  }

  test("spawns a metal and a water brother with 13,874 HP each", () => {
    const { rt } = startRun(15);
    const { count, buffer } = rt.enemies;

    expect(count).toBe(2);
    expect(Math.round(rt.enemies.maxHp[0]!)).toBe(13_874);
    expect(Math.round(rt.enemies.maxHp[1]!)).toBe(13_874);
    expect(
      [0, 1].map((slot) => ELEMENTS[buffer.elementIndex[slot]!]).sort(),
    ).toEqual(["kim", "thuy"]);
  });

  test("never starts both brothers' telegraphs within 0.4s", () => {
    const { arena } = spawnBrothers();
    const starts: { tick: number; source: number }[] = [];
    for (let tick = 0; tick < 1200; tick += 1) {
      for (const event of ofType(arena.run(1), "telegraphStarted")) {
        starts.push({ tick, source: event.sourceUid });
      }
    }

    expect(new Set(starts.map(({ source }) => source)).size).toBe(2);
    for (let index = 1; index < starts.length; index += 1) {
      const previous = starts[index - 1]!;
      const next = starts[index]!;
      if (next.source === previous.source) continue;
      expect(next.tick - previous.tick).toBeGreaterThanOrEqual(STAGGER_TICKS);
    }
  });

  test("enrages the surviving brother", () => {
    const { arena, metal, water } = spawnBrothers();
    arena.run(1);
    const { enemies } = arena.rt;
    const slot = arena.slotOf(water);
    const damage = enemies.damage[slot]!;
    const speed = enemies.speed[slot]!;

    burst(arena.rt, arena.slotOf(metal));
    arena.run(1);

    const survivor = arena.slotOf(water);
    expect(arena.alive(metal)).toBe(false);
    expect(enemies.damage[survivor]).toBeCloseTo(damage * 1.15, 3);
    expect(enemies.speed[survivor]).toBeCloseTo(speed * 1.2, 3);
    expect(elementOf(arena, water)).toBe("thuy");
  });

  test("clears the wave only when both brothers are dead", () => {
    const { rt, step } = startRun(15);
    step();

    burst(rt, 0);
    step();
    step();
    expect(rt.enemies.count).toBe(1);
    expect(rt.status).toBe("running");

    burst(rt, 0);
    step();
    expect(rt.status).toBe("cleared");
  });
});

describe("hanBangTruongLao", () => {
  test("adds rings and avalanches across three water phases", () => {
    const arena = arenaFor(20);
    const uid = arena.spawn("hanBangTruongLao", 250);
    expect(elementOf(arena, uid)).toBe("thuy");

    woundTo(arena, uid, 0.65);
    const second = ofType(arena.run(1), "bossPhaseChanged");
    woundTo(arena, uid, 0.32);
    const third = ofType(arena.run(1), "bossPhaseChanged");

    expect(second).toMatchObject([{ phaseIndex: 1, element: "thuy" }]);
    expect(third).toMatchObject([{ phaseIndex: 2, element: "thuy" }]);
  });

  test("leaves frost fields behind its ice pillars", () => {
    const arena = arenaFor(20);
    arena.spawn("hanBangTruongLao", 530);

    arena.runUntil(() => arena.rt.fields.count > 0, 3000);

    expect(arena.rt.fields.buffer.radius[0]).toBe(80);
  });
});

describe("huyetMaTuongQuan", () => {
  function hitsDuringHellRing(distance: number): boolean {
    const arena = arenaFor(25);
    const uid = arena.spawn("huyetMaTuongQuan", 250);
    woundTo(arena, uid, 0.3);
    const { buffer } = arena.rt.telegraphs;
    let ringUid = -1;
    arena.runUntil(() => {
      for (let slot = 0; slot < arena.rt.telegraphs.count; slot += 1) {
        if (Math.round(buffer.extentA[slot]!) !== 120) continue;
        ringUid = buffer.uid[slot]!;
        arena.moveHero(buffer.x[slot]! - distance, buffer.z[slot]!);
        return true;
      }
      return false;
    }, 2400);
    const resolved = arena
      .seconds(1.3)
      .flatMap((event) =>
        event.type === "telegraphResolved" && event.telegraphUid === ringUid
          ? [event]
          : [],
      );
    expect(resolved).toHaveLength(1);
    return resolved[0]!.hitHero;
  }

  test("keeps a 120 su safe core inside luyenNguc", () => {
    expect(hitsDuringHellRing(80)).toBe(false);
    expect(hitsDuringHellRing(200)).toBe(true);
  });
});

describe("voDienTongSu", () => {
  test("spawns at about 155,000 HP", () => {
    const { rt } = startRun(30);

    expect(rt.enemies.maxHp[0]).toBeGreaterThan(154_000);
    expect(rt.enemies.maxHp[0]).toBeLessThan(156_000);
    expect(rt.enemies.armor[0]).toBe(32);
  });

  test("shifts from metal to water to wood", () => {
    const arena = arenaFor(30);
    const uid = arena.spawn("voDienTongSu", 250);
    expect(elementOf(arena, uid)).toBe("kim");

    woundTo(arena, uid, 0.71);
    arena.run(1);
    expect(elementOf(arena, uid)).toBe("kim");
    woundTo(arena, uid, 0.69);
    arena.run(1);
    expect(elementOf(arena, uid)).toBe("thuy");
    woundTo(arena, uid, 0.34);
    arena.run(1);
    expect(elementOf(arena, uid)).toBe("moc");
  });

  test.each([
    [0.69, 1],
    [0.34, 2],
  ])(
    "loses at most 9%% max HP while shifting at %f HP",
    (ratio, phaseIndex) => {
      const arena = arenaFor(30);
      const uid = arena.spawn("voDienTongSu", 500);
      const { enemies } = arena.rt;
      const hpRatio = () => {
        const slot = arena.slotOf(uid);
        return enemies.hp[slot]! / enemies.maxHp[slot]!;
      };
      if (phaseIndex === 2) {
        woundTo(arena, uid, 0.69);
        arena.seconds(3);
      }
      woundTo(arena, uid, ratio);
      expect(ofType(arena.run(1), "bossPhaseChanged")).toHaveLength(1);

      for (let hit = 0; hit < 15; hit += 1) {
        burst(arena.rt, arena.slotOf(uid));
        arena.run(6);
      }

      expect(hpRatio()).toBeCloseTo(ratio - 0.09, 4);
      expect(enemies.bossPhase[arena.slotOf(uid)]).toBe(phaseIndex);

      arena.seconds(0.2);
      burst(arena.rt, arena.slotOf(uid));
      arena.run(1);
      expect(arena.alive(uid)).toBe(false);
    },
  );

  test("deals no contact damage while shifting", () => {
    const arena = arenaFor(30);
    const uid = arena.spawn("voDienTongSu", 500);
    woundTo(arena, uid, 0.69);
    arena.run(1);
    const touch = (ticks: number) => {
      let taken = 0;
      for (let tick = 0; tick < ticks; tick += 1) {
        arena.moveHero(arena.xOf(uid), arena.zOf(uid));
        taken += damageTaken(arena.run(1));
      }
      return taken;
    };

    expect(touch(90)).toBe(0);
    expect(touch(90)).toBeGreaterThan(0);
  });
});
