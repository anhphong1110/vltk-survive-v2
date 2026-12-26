import { describe, expect, it } from "vitest";
import {
  createGearArena,
  hitsIn,
  seconds,
  triggersIn,
} from "./legendary.harness.ts";

function giapArena() {
  const arena = createGearArena({
    legendaries: ["giapVayDong"],
    actives: ["lienLoi", "thienTeTanLoi"],
    buffs: ["hoTheLoiCuong", "danLoiQuyNguyen"],
  });
  for (const slot of arena.rt.skillBar.active) slot.cooldownSeconds = 999;
  const { slot } = arena.spawn(60, 0);
  const hurt = (amount: number) => arena.rt.damageHero(amount, slot);
  const breakShield = () => {
    arena.rt.addShield(50);
    hurt(100);
  };
  return { ...arena, hurt, breakShield };
}

describe("giapVayDong", () => {
  it("releases a nova for 150% of the strongest active on a break", () => {
    const arena = giapArena();
    const [defense, offense] = arena.rt.skillBar.buffs;
    defense!.cooldownSeconds = 10;
    offense!.cooldownSeconds = 10;
    arena.breakShield();
    const events = arena.run(1);

    expect(triggersIn(events, "giapVayDong")).toHaveLength(1);
    expect(hitsIn(events).map((hit) => hit.amount)).toEqual([
      expect.closeTo(88 * 1.5),
    ]);
    expect(defense!.cooldownSeconds).toBeCloseTo(10 - 14 * 0.4, 1);
    expect(offense!.cooldownSeconds).toBeCloseTo(10, 1);
  });

  it.each([
    [0.5, 1],
    [1.2, 0],
  ])("counts losses %fs apart in a 1s window", (gap, triggered) => {
    const arena = giapArena();
    arena.hurt(140);
    const first = arena.run(seconds(gap));
    arena.hurt(140);
    const second = arena.run(1);

    expect(triggersIn(first, "giapVayDong")).toHaveLength(0);
    expect(triggersIn(second, "giapVayDong")).toHaveLength(triggered);
  });

  it("waits 8s before the next nova", () => {
    const arena = giapArena();
    arena.breakShield();
    arena.run(seconds(5));
    arena.breakShield();
    const early = arena.run(seconds(3.1));
    arena.breakShield();
    const late = arena.run(1);

    expect(triggersIn(early, "giapVayDong")).toHaveLength(0);
    expect(triggersIn(late, "giapVayDong")).toHaveLength(1);
  });
});

describe("huyetTamY", () => {
  function bloodArena(lifeSteal: number) {
    const arena = createGearArena({
      legendaries: ["huyetTamY"],
      actives: ["thienTeTanLoi"],
      lifeSteal,
    });
    const enemy = arena.spawn(100, 0);
    const strike = () => {
      arena.rt.enemies.buffer.x[enemy.slot] = 100;
      arena.rt.skillBar.active[0]!.cooldownSeconds = 0;
      const events = arena.run(seconds(1));
      arena.rt.enemies.buffer.x[enemy.slot] = 2000;
      return events;
    };
    return { ...arena, strike };
  }

  it("grants 3% life steal", () => {
    const arena = bloodArena(0);
    arena.rt.snapshot.hero.hp = 500;
    const damage = hitsIn(arena.strike())[0]!.amount;

    expect(arena.rt.snapshot.hero.hp).toBeCloseTo(500 + damage * 0.03);
    expect(arena.rt.snapshot.hero.shield).toBe(0);
  });

  it("turns excess healing into a shield capped at 30% Max HP", () => {
    const arena = bloodArena(20);
    arena.strike();

    expect(arena.rt.snapshot.hero.shield).toBeCloseTo(300);
    expect(arena.rt.bloodShield).toBeCloseTo(300);
  });

  it("expires after 6s without a refresh and keeps other shields", () => {
    const arena = bloodArena(20);
    arena.rt.addShield(100);
    arena.strike();
    arena.run(seconds(3));
    arena.strike();
    arena.run(seconds(4));
    expect(arena.rt.snapshot.hero.shield).toBeCloseTo(400);

    arena.run(seconds(2.5));
    expect(arena.rt.snapshot.hero.shield).toBeCloseTo(100);
    expect(arena.rt.bloodShield).toBe(0);
  });
});

describe("ungCuoiGio", () => {
  function dodgeArena() {
    const arena = createGearArena({ legendaries: ["ungCuoiGio"] });
    const { slot } = arena.spawn(600, 0);
    const shoot = () => {
      const request = arena.rt.projectileRequest;
      request.x = arena.rt.snapshot.hero.x + 60;
      request.z = 0;
      request.directionRadians = Math.PI;
      request.speed = 300;
      request.radius = 8;
      request.lifeSeconds = 2;
      request.damage = 10;
      request.splashRadius = 0;
      request.pierce = 0;
      arena.rt.spawnHostileProjectile(slot);
    };
    const mark = (radius: number, durationSeconds: number) => {
      const request = arena.rt.telegraphRequest;
      request.x = arena.rt.snapshot.hero.x;
      request.z = 0;
      request.facingRadians = 0;
      request.shape = "circle";
      request.extentA = radius;
      request.extentB = 0;
      request.durationSeconds = durationSeconds;
      request.damage = 10;
      arena.rt.spawnTelegraph(slot);
    };
    const dash = () => [
      ...arena.run(1, { dash: true, moveX: 1 }),
      ...arena.run(seconds(0.3)),
    ];
    return { ...arena, shoot, mark, dash };
  }

  it("refunds the dash and grants 30% attack speed for 2.5s", () => {
    const arena = dodgeArena();
    const base = arena.rt.attackSpeed();
    arena.shoot();
    const events = arena.dash();

    expect(triggersIn(events, "ungCuoiGio")).toHaveLength(1);
    expect(arena.rt.heroMotion.dashCooldownSeconds).toBe(0);
    expect(arena.rt.attackSpeed()).toBeCloseTo(base * 1.3);
    arena.run(seconds(2.5));
    expect(arena.rt.attackSpeed()).toBeCloseTo(base);
  });

  it("triggers once per dash and then waits 5s", () => {
    const arena = dodgeArena();
    arena.shoot();
    arena.shoot();
    const first = arena.dash();
    arena.shoot();
    const second = arena.dash();
    arena.run(seconds(5));
    arena.shoot();
    const third = arena.dash();

    expect(triggersIn(first, "ungCuoiGio")).toHaveLength(1);
    expect(triggersIn(second, "ungCuoiGio")).toHaveLength(0);
    expect(triggersIn(third, "ungCuoiGio")).toHaveLength(1);
  });

  it("counts a telegraph detonating within 0.15s", () => {
    const arena = dodgeArena();
    arena.mark(400, 1);
    arena.run(seconds(0.9));

    expect(triggersIn(arena.dash(), "ungCuoiGio")).toHaveLength(1);
    expect(arena.rt.heroMotion.dashCooldownSeconds).toBe(0);
  });

  it("ignores a telegraph left long before it detonates", () => {
    const arena = dodgeArena();
    arena.mark(70, 1);
    arena.run(seconds(0.5));

    expect(triggersIn(arena.dash(), "ungCuoiGio")).toHaveLength(0);
    expect(arena.rt.heroMotion.dashCooldownSeconds).toBeGreaterThan(1);
  });
});
