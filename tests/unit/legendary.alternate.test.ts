import { describe, expect, it } from "vitest";
import type {
  ElementId,
  LegendaryEffectId,
} from "../../src/contracts/index.ts";
import { armorMitigation } from "../../src/rules/damage.ts";
import {
  BOSS,
  createGearArena,
  DUMMY,
  hitsIn,
  METAL,
  seconds,
  triggersIn,
  type GearLoadout,
} from "./legendary.harness.ts";

type Arena = ReturnType<typeof createGearArena>;

function pairArena(loadout: GearLoadout, second: typeof DUMMY | typeof BOSS) {
  const arena = createGearArena({ actives: ["lienLoi"], ...loadout });
  const first = arena.spawn(100, 0, METAL);
  const target = arena.spawn(150, 0, second);
  return { arena, first, target };
}

function runUntilTrigger(arena: Arena, effectId: LegendaryEffectId) {
  for (let tick = 0; tick < seconds(5); tick += 1) {
    const events = arena.run(1);
    if (triggersIn(events, effectId).length > 0) return events;
  }
  throw new Error(`${effectId} never triggered`);
}

function alternating(weapon: ElementId, second: typeof DUMMY | typeof BOSS) {
  const pair = pairArena({ legendaries: ["amDuongBoi"], weapon }, second);
  const events = runUntilTrigger(pair.arena, "amDuongBoi");
  return { ...pair, events };
}

describe("amDuongBoi", () => {
  it("adds 30% on a target of another element, once per 3s", () => {
    const control = pairArena({}, DUMMY);
    const plain = hitsIn(control.arena.run(seconds(1)), control.target.uid)[0]!;
    const { arena, target } = pairArena(
      { legendaries: ["amDuongBoi"] },
      DUMMY,
    );
    const events = arena.run(seconds(10));
    const triggers = triggersIn(events, "amDuongBoi");

    expect(hitsIn(events, target.uid)[0]!.amount).toBeCloseTo(
      plain.amount * 1.3,
    );
    expect(triggers.length).toBeGreaterThanOrEqual(3);
    for (let index = 1; index < triggers.length; index += 1) {
      const gap = triggers[index]! - triggers[index - 1]!;
      expect(gap).toBeGreaterThanOrEqual(seconds(3));
    }
  });

  it("adds 30% when the primary delivery changes", () => {
    const build = (legendaries: LegendaryEffectId[]) => {
      const arena = createGearArena({
        legendaries,
        actives: ["lienLoi", "loiTrong"],
      });
      const bar = arena.rt.skillBar.active;
      bar[1]!.cooldownSeconds = 999;
      arena.spawn(50, 0);
      const opening = arena.run(seconds(0.5));
      bar[0]!.cooldownSeconds = 999;
      bar[1]!.cooldownSeconds = 0;
      const second = arena.run(seconds(0.5));
      return { opening, second };
    };
    const control = build([]);
    const equipped = build(["amDuongBoi"]);

    expect(triggersIn(equipped.opening, "amDuongBoi")).toHaveLength(0);
    expect(triggersIn(equipped.second, "amDuongBoi")).toHaveLength(1);
    expect(hitsIn(equipped.second)[0]!.amount).toBeCloseTo(
      hitsIn(control.second)[0]!.amount * 1.3,
    );
  });

  it("triggers once for one long cast after a delivery change", () => {
    const arena = createGearArena({
      legendaries: ["amDuongBoi"],
      actives: ["lienLoi", "loiKiemTran"],
    });
    const [chain, orbit] = arena.rt.skillBar.active;
    orbit!.cooldownSeconds = 999;
    arena.spawn(90, 0);
    arena.run(seconds(0.5));
    chain!.cooldownSeconds = 999;
    orbit!.cooldownSeconds = 0;
    const first = arena.run(1);
    orbit!.cooldownSeconds = 999;
    const events = [...first, ...arena.run(seconds(5))];

    expect(triggersIn(events, "amDuongBoi")).toHaveLength(1);
  });

  it("stays quiet for one element and one delivery", () => {
    const arena = createGearArena({
      legendaries: ["amDuongBoi"],
      actives: ["lienLoi"],
    });
    arena.spawn(100, 0);
    arena.spawn(150, 0);

    expect(triggersIn(arena.run(seconds(5)), "amDuongBoi")).toHaveLength(0);
  });

  it("gives a kim weapon 20% armor penetration on that hit", () => {
    const armored = (legendaries: LegendaryEffectId[]) => {
      const pair = pairArena({ legendaries, weapon: "kim" }, DUMMY);
      pair.arena.rt.enemies.armor[pair.target.slot] = 100;
      return hitsIn(pair.arena.run(seconds(0.5)), pair.target.uid)[0]!.amount;
    };
    const pierced = armorMitigation(100, 0.2) / armorMitigation(100, 0);

    expect(armored(["amDuongBoi"])).toBeCloseTo(armored([]) * 1.3 * pierced);
  });

  it("heals 1% Max HP with a moc weapon", () => {
    const { arena } = pairArena(
      { legendaries: ["amDuongBoi"], weapon: "moc" },
      DUMMY,
    );
    arena.rt.snapshot.hero.hp = 500;
    arena.run(seconds(0.5));

    expect(arena.rt.snapshot.hero.hp).toBe(510);
  });

  it("slows to 0.75 for 1.5s with a thuy weapon", () => {
    const { arena, target } = alternating("thuy", DUMMY);
    const { enemies } = arena.rt;

    expect(enemies.slowFactor[target.slot]).toBeCloseTo(0.75);
    expect(enemies.slowSeconds[target.slot]).toBeCloseTo(1.5, 1);
  });

  it("burns 30% of the hit over 2s with a hoa weapon", () => {
    const { arena, target, events } = alternating("hoa", DUMMY);
    const hit = hitsIn(events, target.uid)[0]!.amount;
    arena.rt.skillBar.active[0]!.cooldownSeconds = 999;
    const burns = hitsIn(arena.run(seconds(3)), target.uid);

    expect(burns).toHaveLength(4);
    for (const burn of burns) expect(burn.amount).toBeCloseTo(hit * 0.075);
    expect(burns[1]!.tick - burns[0]!.tick).toBe(seconds(0.5));
  });

  it.each([
    [DUMMY, 0.3],
    [BOSS, 0.09],
  ] as const)("stuns %s with a tho weapon for %fs", (kind, expected) => {
    const { arena, target } = alternating("tho", kind);

    expect(arena.rt.enemies.stunSeconds[target.slot]).toBeCloseTo(expected, 1);
    expect(arena.rt.enemies.stunSeconds[target.slot]).toBeLessThanOrEqual(
      expected + 1e-6,
    );
  });
});
