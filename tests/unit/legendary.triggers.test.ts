import { describe, expect, it } from "vitest";
import type { RelicId, SetBonusId } from "../../src/contracts/index.ts";
import {
  BOSS,
  createGearArena,
  DUMMY,
  hitsIn,
  seconds,
  triggersIn,
  type GearLoadout,
} from "./legendary.harness.ts";

function guarded(loadout: GearLoadout) {
  const arena = createGearArena({ actives: ["lienLoi"], ...loadout });
  for (const slot of arena.rt.skillBar.active) slot.cooldownSeconds = 999;
  const enemy = arena.spawn(60, 0, DUMMY);
  const breakShield = () => {
    arena.rt.addShield(50);
    arena.rt.damageHero(500, enemy.slot);
  };
  return { ...arena, enemy, breakShield };
}

describe("anti-recursion", () => {
  it("lets a legendary nova crit without charging doanHonDao", () => {
    const arena = guarded({
      legendaries: ["giapVayDong", "doanHonDao"],
      actives: ["loiTrong"],
      critChance: 1,
    });
    arena.breakShield();
    const nova = arena.run(seconds(0.5));
    arena.rt.skillBar.active[0]!.cooldownSeconds = 0;
    const cast = arena.run(seconds(0.5));

    expect(triggersIn(nova, "giapVayDong")).toHaveLength(1);
    expect(triggersIn(cast, "doanHonDao")).toHaveLength(0);
  });

  it("keeps set strikes and extra hits from chaining", () => {
    const arena = guarded({
      legendaries: ["canLongVan"],
      sets: ["thienLoi-4"],
    });
    arena.rt.skillBar.active[0]!.cooldownSeconds = 0;
    const amounts = hitsIn(arena.run(seconds(0.8))).map((hit) => hit.amount);

    expect([...amounts].sort((a, b) => a - b)).toEqual(
      [0.3, 0.3, 0.8, 1].map((share) => expect.closeTo(22 * share)),
    );
  });
});

describe("shield break stun", () => {
  it.each([
    ["huyenVu-4 alone", ["huyenVu-4"], null, DUMMY, 0.6],
    ["the bell alone", [], "relic:chuongNgocNut", DUMMY, 0.8],
    ["both without stacking", ["huyenVu-4"], "relic:chuongNgocNut", DUMMY, 0.8],
    ["a boss", ["huyenVu-4"], "relic:chuongNgocNut", BOSS, 0.24],
  ] as const)("stuns for %s", (_label, sets, relic, kind, expected) => {
    const arena = guarded({
      sets: [...sets] as SetBonusId[],
      ...(relic === null ? {} : { relic: relic satisfies RelicId }),
    });
    const target = kind === BOSS ? arena.spawn(-60, 0, BOSS) : arena.enemy;
    arena.breakShield();
    arena.run(1);
    const stun = arena.rt.enemies.stunSeconds[target.slot]!;

    expect(stun).toBeLessThanOrEqual(expected + 1e-6);
    expect(stun).toBeGreaterThan(expected - 0.02);
  });
});

describe("set and relic triggers", () => {
  it("adds a thienLoi strike at most once per 1.5s", () => {
    const arena = guarded({ sets: ["thienLoi-4"] });
    const cast = () => {
      arena.rt.skillBar.active[0]!.cooldownSeconds = 0;
      const events = arena.run(seconds(0.6));
      arena.rt.skillBar.active[0]!.cooldownSeconds = 999;
      return hitsIn(events).map((hit) => hit.amount);
    };
    const first = cast();
    const early = cast();
    arena.run(seconds(1));
    const late = cast();

    expect(first).toEqual([expect.closeTo(22), expect.closeTo(22 * 0.8)]);
    expect(early).toHaveLength(1);
    expect(late).toHaveLength(2);
  });

  it("shields 20% on a buff cast at most once per 6s", () => {
    const arena = createGearArena({
      sets: ["huyenVu-4"],
      buffs: ["danLoiQuyNguyen"],
    });
    const recast = () => {
      const buff = arena.rt.skillBar.buffs[0]!;
      buff.cooldownSeconds = 0;
      buff.remainingSeconds = 0;
      arena.run(1, { buffSlot0: true });
      return arena.rt.snapshot.hero.shield;
    };

    expect(recast()).toBeCloseTo(200);
    expect(recast()).toBeCloseTo(200);
    arena.run(seconds(6));
    expect(recast()).toBeCloseTo(400);
  });

  it("opens a wave with a 35% shield and 6% more damage taken", () => {
    const bell = createGearArena({ relic: "relic:chuongNgocNut" });
    const plain = createGearArena();
    expect(bell.rt.snapshot.hero.shield).toBeCloseTo(350);
    expect(bell.rt.legendary.damageTakenMultiplier).toBeCloseTo(1.06);
    expect(plain.rt.snapshot.hero.shield).toBe(0);
  });

  it("empowers damage for 2s after a dash and slows the dash", () => {
    const arena = guarded({ relic: "relic:tuiGioRach" });
    const cast = () => {
      arena.rt.enemies.buffer.x[arena.enemy.slot] =
        arena.rt.snapshot.hero.x + 60;
      arena.rt.skillBar.active[0]!.cooldownSeconds = 0;
      const events = arena.run(seconds(0.5));
      arena.rt.skillBar.active[0]!.cooldownSeconds = 999;
      return hitsIn(events)[0]!.amount;
    };
    const plain = cast();
    arena.run(1, { dash: true, moveX: 1 });
    const cooldown = arena.rt.heroMotion.dashCooldownSeconds;
    arena.run(seconds(0.3));
    const empowered = cast();
    arena.run(seconds(2));

    expect(cooldown).toBeCloseTo(2.2 * 1.2, 1);
    expect(empowered).toBeCloseTo(plain * 1.2);
    expect(cast()).toBeCloseTo(plain);
  });
});
