import { Matrix4, Vector3 } from "three";
import { describe, expect, test, vi } from "vitest";
import {
  createWorldSnapshot,
  SKILL_VARIANT_LEVEL,
  suToWorldUnits,
} from "../../src/contracts/index.ts";
import type {
  ActiveSkillId,
  LearnedActiveSkill,
  SimEvent,
  SkillVariantId,
} from "../../src/contracts/index.ts";
import { RenderEngine } from "../../src/render/index.ts";
import { showCombatEffect } from "../../src/render/loop/combatEffects.ts";
import {
  createGearArena,
  seconds,
  type GearLoadout,
} from "./legendary.harness.ts";
import { attribute, draw, transform } from "./vfx.harness.ts";

type SkillCastEvent = Extract<SimEvent, { type: "skillPhaseStarted" }>;

const TARGET_OFFSET_SU = 80;

function learned(
  skillId: ActiveSkillId,
  variantId: SkillVariantId | null,
): LearnedActiveSkill {
  return variantId === null
    ? { skillId, level: 1, variantId }
    : { skillId, level: SKILL_VARIANT_LEVEL, variantId };
}

function expectWithin5Percent(actual: number, expected: number): void {
  expect(Math.abs(actual - expected)).toBeLessThanOrEqual(
    Math.abs(expected) * 0.05 + 1e-4,
  );
}

function activeCasts(events: readonly { readonly event: SimEvent }[]) {
  return events.flatMap(({ event }) =>
    event.type === "skillPhaseStarted" && event.phase === "active"
      ? [event]
      : [],
  );
}

function arenaFor(skill: LearnedActiveSkill, loadout: GearLoadout) {
  const arena = createGearArena({ ...loadout, actives: [skill] });
  const { x, z } = arena.sim.snapshot.hero;
  const enemy = arena.spawn(x + TARGET_OFFSET_SU, z + TARGET_OFFSET_SU / 2);
  return { ...arena, enemy };
}

function drawCast(event: SkillCastEvent, skill: LearnedActiveSkill) {
  const engine = new RenderEngine();
  showCombatEffect(
    engine,
    createWorldSnapshot(),
    { activeSkills: [skill] },
    event,
    0,
  );
  draw(engine, 0);
  return engine.mobs.bursts.batch;
}

function recordImpacts(arena: ReturnType<typeof arenaFor>) {
  const impacts: { x: number; z: number; radius: number }[] = [];
  vi.spyOn(arena.rt, "noteImpact").mockImplementation((x, z, source) => {
    impacts.push({ x, z, radius: source.aoeRadius! });
  });
  return impacts;
}

const STRIKES = [
  ["thienTeTanLoi", null, undefined],
  ["thienTeTanLoi", "thienTeTanLoi-a", undefined],
  ["viemBocTram", null, "lietHoa"],
  ["viemBocTram", "viemBocTram-a", "lietHoa"],
  ["phuongHoangNietBan", null, "lietHoa"],
  ["phuongHoangNietBan", "phuongHoangNietBan-a", "lietHoa"],
] as const;

describe("aimed strike parity", () => {
  test.each(STRIKES)(
    "draws %s %s where and as large as the sim hits",
    (skillId, variantId, school) => {
      for (const radiusPct of [0, 0.35]) {
        const skill = learned(skillId, variantId);
        const arena = arenaFor(skill, { school, resolved: { radiusPct } });
        const impacts = recordImpacts(arena);

        const [cast] = activeCasts(arena.run(seconds(1)));
        const { x, z, radius } = impacts[0]!;
        const batch = drawCast(cast!, skill);
        const { position, scale } = transform(batch, 0);

        expect(cast!.radiusScale).toBeCloseTo(1 + radiusPct);
        expect(cast!.coneHalfAngleRadians).toBe(0);
        expect(batch.mesh.count).toBe(1);
        expectWithin5Percent(position.x, suToWorldUnits(x));
        expectWithin5Percent(position.z, suToWorldUnits(z));
        expectWithin5Percent(scale.x, suToWorldUnits(radius));
      }
    },
  );

  test("reports the impact point when the target moves in the windup", () => {
    const skill = learned("thienTeTanLoi", null);
    const arena = arenaFor(skill, {});
    const windup = arena.run(1);
    const { enemies } = arena.rt;
    enemies.buffer.x[arena.enemy.slot]! += 90;
    const [cast] = activeCasts(arena.run(seconds(1)));
    const [first] = windup.flatMap(({ event }) =>
      event.type === "skillPhaseStarted" ? [event] : [],
    );

    expect(cast!.targetX - first!.targetX).toBeCloseTo(90);
    expect(cast!.targetX).toBeCloseTo(enemies.buffer.x[arena.enemy.slot]!);
  });

  test("announces the echoed strike with its wider radius", () => {
    const skill = learned("thienTeTanLoi", null);
    const arena = arenaFor(skill, {
      legendaries: ["ngocBoiSongNgu"],
      buffs: ["hoTheLoiCuong"],
    });
    const impacts = recordImpacts(arena);
    const events = arena.run(1, { buffSlot0: true });
    const [echo] = activeCasts(events);
    const { x, radius } = impacts[0]!;

    expect(echo!.radiusScale).toBeCloseTo(1.5);
    expect(echo!.targetX).toBeCloseTo(x);
    expectWithin5Percent(
      transform(drawCast(echo!, skill), 0).scale.x,
      suToWorldUnits(radius),
    );
  });
});

describe("repeated strikes and scaled areas", () => {
  function drawEvents(
    events: readonly { readonly event: SimEvent }[],
    skill: LearnedActiveSkill,
  ) {
    const engine = new RenderEngine();
    for (const { event } of events) {
      showCombatEffect(
        engine,
        createWorldSnapshot(),
        { activeSkills: [skill] },
        event,
        0,
      );
    }
    draw(engine, 0);
    return engine.mobs.bursts.batch;
  }

  function areaEvents(events: ReturnType<ReturnType<typeof arenaFor>["run"]>) {
    return events.filter(
      ({ event }) =>
        event.type === "skillStrikeLanded" ||
        event.type === "buffStarted" ||
        (event.type === "skillPhaseStarted" && event.phase === "active"),
    );
  }

  test("rings all three thienTeTanLoi-a impacts at the sim radius", () => {
    const skill = learned("thienTeTanLoi", "thienTeTanLoi-a");
    const arena = arenaFor(skill, { resolved: { radiusPct: 0.35 } });
    const { x, z } = arena.sim.snapshot.hero;
    arena.spawn(x - 180, z);
    arena.spawn(x, z + 180);
    const impacts = recordImpacts(arena);
    const events = areaEvents(arena.run(seconds(1)));
    const batch = drawEvents(events, skill);

    expect(impacts).toHaveLength(3);
    expect(batch.mesh.count).toBe(3);
    const rings = [0, 1, 2].map((index) => transform(batch, index));
    for (const { x, z, radius } of impacts) {
      const ring = rings.find(
        ({ position }) =>
          Math.hypot(
            position.x - suToWorldUnits(x),
            position.z - suToWorldUnits(z),
          ) < 0.01,
      );
      expectWithin5Percent(ring!.scale.x, suToWorldUnits(radius));
    }
  });

  test("widens the loiTrong ring by the armed range bonus", () => {
    const skill = learned("loiTrong", null);
    const arena = createGearArena({
      legendaries: ["muLongHac"],
      actives: [skill],
    });
    arena.run(1, { dash: true, moveX: 1 });
    arena.run(seconds(0.3));
    const { x, z } = arena.sim.snapshot.hero;
    arena.spawn(x + 60, z);
    const strike = vi.spyOn(arena.rt, "strikeCircle");
    const events = areaEvents(arena.run(seconds(0.5)));
    const radius = strike.mock.calls[0]![2];

    expect(radius).toBeGreaterThan(110);
    expectWithin5Percent(
      transform(drawEvents(events, skill), 0).scale.x,
      suToWorldUnits(radius),
    );
  });

  test("widens the buff ring by the radius bonus", () => {
    const skill = learned("thienTeTanLoi", null);
    const arena = createGearArena({
      buffs: ["hoTheLoiCuong"],
      resolved: { radiusPct: 0.35 },
    });
    const strike = vi.spyOn(arena.rt, "strikeCircle");
    const events = areaEvents(arena.run(1, { buffSlot0: true }));
    const radius = strike.mock.calls[0]![2];

    expect(radius).toBeCloseTo(85 * 1.35);
    expectWithin5Percent(
      transform(drawEvents(events, skill), 0).scale.x,
      suToWorldUnits(radius),
    );
  });
});

describe("cone parity", () => {
  test.each([null, "lietDiaChan-a", "lietDiaChan-b"] as const)(
    "draws the lietDiaChan %s cone the sim strikes",
    (variantId) => {
      for (const radiusPct of [0, 0.35]) {
        const skill = learned("lietDiaChan", variantId);
        const arena = arenaFor(skill, { resolved: { radiusPct } });
        const strike = vi.spyOn(arena.rt, "strikeCone");

        const [cast] = activeCasts(arena.run(seconds(1)));
        const [x, z, radius, facing, halfAngle] = strike.mock.calls[0]!;
        const batch = drawCast(cast!, skill);
        const matrix = new Matrix4();
        batch.mesh.getMatrixAt(0, matrix);
        const { position, scale } = transform(batch, 0);
        const axis = new Vector3(1, 0, 0).applyMatrix4(matrix).sub(position);

        expect(cast!.range).toBeCloseTo(radius);
        expect(batch.mesh.count).toBe(1);
        expectWithin5Percent(position.x, suToWorldUnits(x));
        expectWithin5Percent(position.z, suToWorldUnits(z));
        expectWithin5Percent(scale.x, suToWorldUnits(radius));
        expectWithin5Percent(
          attribute(batch, "instanceSector", 0)[0]!,
          halfAngle,
        );
        expect(Math.atan2(axis.z, axis.x)).toBeCloseTo(facing);
      }
    },
  );

  test("keeps full rings unrotated after a cone used the slot", () => {
    const engine = new RenderEngine();
    const bursts = engine.mobs.bursts;
    engine.spawnSector(0, 0, 100, 0, 0, 100, ringCue(), 1.2, 0.5);
    draw(engine, 0);
    engine.spawnBurst(0, 0, 100, 0, 200, 100);
    draw(engine, 200);

    expect(attribute(bursts.batch, "instanceSector", 0)[0]).toBe(0);
  });
});

function ringCue() {
  return {
    style: "ring",
    layers: 1,
    motion: "staticRing",
    reducedMotionMode: "staticRing",
  } as const;
}
