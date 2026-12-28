import { describe, expect, test, vi } from "vitest";
import {
  HUYEN_LOI_SKILL_SPECS,
  validateSkillSpec,
  validateSkillSpecs,
} from "../../src/data/index.ts";
import { SECT_SKILL_SPECS } from "../../src/data/skills/catalog.ts";
import {
  createSkillRegistry,
  registerHuyenLoiSkills,
} from "../../src/sim/index.ts";
import { createArena, hitsIn } from "./skills.huyenLoi.harness.ts";

const amounts = (hits: readonly { amount: number }[]) =>
  hits.map((hit) => Number(hit.amount.toFixed(3)));
const uids = (hits: readonly { uid: number }[]) => hits.map((hit) => hit.uid);

function chainArena(variantId: "lienLoi-a" | "lienLoi-b" | null = null) {
  const level = variantId === null ? 1 : 4;
  return createArena({
    actives: [{ skillId: "lienLoi", level, variantId }],
  });
}

describe("Huyền Lôi data", () => {
  test("all 8 specs and 12 variants validate without issues", () => {
    for (const spec of HUYEN_LOI_SKILL_SPECS) {
      expect(validateSkillSpec(spec)).toStrictEqual([]);
    }
    expect(validateSkillSpecs(HUYEN_LOI_SKILL_SPECS)).toStrictEqual([]);
    const actives = HUYEN_LOI_SKILL_SPECS.filter(
      (spec) => spec.kind === "active",
    );
    expect(actives).toHaveLength(6);
    expect(HUYEN_LOI_SKILL_SPECS).toHaveLength(8);
    expect(actives.flatMap((spec) => spec.variants)).toHaveLength(12);
  });

  test("registers every Huyền Lôi skill", () => {
    const registry = registerHuyenLoiSkills(createSkillRegistry());
    expect(registry.all().map((definition) => definition.id)).toStrictEqual(
      SECT_SKILL_SPECS.huyenLoi.map((spec) => spec.id),
    );
  });
});

describe("manual cone aim", () => {
  test("keeps all three lietDiaChan-b quakes on the announced facing", () => {
    const arena = createArena({
      actives: [
        { skillId: "lietDiaChan", level: 4, variantId: "lietDiaChan-b" },
      ],
    });
    const ahead = arena.spawn(150, 0);
    arena.spawn(0, 150);
    const strike = vi.spyOn(arena.rt, "strikeCone");
    const manual = { autoAim: false, aimAssist: false, aimX: 1, aimZ: 0 };

    const events = [];
    while (strike.mock.calls.length === 0) events.push(...arena.run(1, manual));
    events.push(...arena.run(60, { ...manual, aimX: 0, aimZ: 1 }));
    const announced = events.flatMap(({ event }) =>
      event.type === "skillPhaseStarted" && event.phase === "active"
        ? [event.facingRadians]
        : [],
    );

    expect(announced).toStrictEqual([0]);
    expect(strike.mock.calls.map((call) => call[3])).toStrictEqual([0, 0, 0]);
    expect(uids(hitsIn(events))).toStrictEqual([
      ahead.uid,
      ahead.uid,
      ahead.uid,
    ]);
  });
});

describe("castChain", () => {
  test("jumps along the line and decays from the fourth hit", () => {
    const arena = chainArena();
    const line = [100, 200, 300, 400, 500].map((x) => arena.spawn(x, 0));
    const hits = hitsIn(arena.run(10));
    expect(uids(hits)).toStrictEqual(line.slice(0, 4).map((e) => e.uid));
    expect(amounts(hits)).toStrictEqual([22, 22, 22, 17.6]);
  });

  test("breaks distance ties by id rather than pool slot", () => {
    const arena = chainArena();
    arena.spawn(-900, 0);
    const first = arena.spawn(100, 0);
    const lower = arena.spawn(200, 60);
    const higher = arena.spawn(200, -60);
    arena.rt.enemies.removeAt(0);
    const hits = hitsIn(arena.run(10));
    expect(uids(hits)).toStrictEqual([first.uid, lower.uid, higher.uid]);
  });

  test("Vạn Lôi Liên Hoàn reaches eight distinct targets", () => {
    const arena = chainArena("lienLoi-a");
    const line = Array.from({ length: 10 }, (_, index) =>
      arena.spawn(60 * (index + 1), 0),
    );
    const hits = hitsIn(arena.run(10));
    expect(uids(hits)).toStrictEqual(line.slice(0, 8).map((e) => e.uid));
  });

  test("Hồi Lôi Kích bounces back and forth for five hits", () => {
    const arena = chainArena("lienLoi-b");
    const near = arena.spawn(100, 0);
    const far = arena.spawn(200, 0);
    const hits = hitsIn(arena.run(10));
    expect(uids(hits)).toStrictEqual([
      near.uid,
      far.uid,
      near.uid,
      far.uid,
      near.uid,
    ]);
    expect(amounts(hits)).toStrictEqual([25.3, 25.3, 25.3, 20.24, 16.867]);
  });

  test("ignores stale marks when the uint16 stamp wraps", () => {
    const arena = chainArena();
    const line = [100, 200, 300, 400].map((x) => arena.spawn(x, 0));
    const expected = line.map((e) => e.uid);
    expect(uids(hitsIn(arena.run(10)))).toStrictEqual(expected);
    for (let stamp = 1; stamp < 0xffff; stamp += 1) arena.rt.beginVisit();
    for (const enemy of line) arena.rt.visit(enemy.slot);
    expect(uids(hitsIn(arena.run(60)))).toStrictEqual(expected);
  });
});
