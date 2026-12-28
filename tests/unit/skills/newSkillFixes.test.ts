import { describe, expect, test } from "vitest";
import { hitsIn } from "../legendary.harness.ts";
import { createSkillArena } from "./newSkills.harness.ts";

const school = "lietHoa";

describe("Hỏa Liêm Trảm burn", () => {
  test("scales with the hero damage multiplier", () => {
    const burnPerTick = (damageMultiplier: number) => {
      const arena = createSkillArena({ school, skill: "hoaLienTram" });
      Object.assign(arena.rt.stats, { damageMultiplier });
      const target = arena.place(80);
      arena.runFor(0.6);
      return arena.rt.enemies.status.scorch.damage[target.slot]!;
    };
    expect(burnPerTick(1)).toBeGreaterThan(0);
    expect(burnPerTick(2) / burnPerTick(1)).toBeCloseTo(2);
  });

  test("reaches a third stack against Kim", () => {
    const arena = createSkillArena({ school, skill: "hoaLienTram" });
    const target = arena.place(80, 0, "kim");
    arena.runFor(4.5);
    expect(arena.rt.enemies.status.scorchStacks[target.slot]).toBe(3);
  });
});

describe("Cửu Dương Liên Hoa", () => {
  test("lands at most one contact blast per enemy each tick", () => {
    const arena = createSkillArena({ school, skill: "cuuDuongLienHoa" });
    const cluster = [arena.place(105), arena.place(105, 20)];
    const clearTrails = () => {
      const { fields } = arena.rt;
      while (fields.count > 0) fields.removeAt(fields.count - 1);
    };
    let blasted = 0;
    for (let tick = 0; tick < 180; tick += 1) {
      clearTrails();
      const events = arena.run(1);
      for (const enemy of cluster) {
        const blasts = hitsIn(events, enemy.uid).filter(
          (hit) => hit.amount > 10,
        ).length;
        expect(blasts).toBeLessThanOrEqual(1);
        blasted += blasts;
      }
    }
    expect(blasted).toBeGreaterThan(0);
  });
});

describe("Ngũ Lôi Oanh Đỉnh heal", () => {
  test("counts bolts, not enemies struck", () => {
    const healed = (enemies: number) => {
      const arena = createSkillArena({ skill: "nguLoiOanhDinh" });
      arena.rt.hero.hp = 100;
      for (let index = 0; index < enemies; index += 1) {
        arena.place(150, index * 10);
      }
      arena.runFor(1.5);
      return arena.rt.hero.hp - 100;
    };
    expect(healed(1)).toBeGreaterThan(0);
    expect(healed(5)).toBeCloseTo(healed(1));
    expect(healed(5)).toBeLessThanOrEqual(arenaCap());
  });
});

function arenaCap(): number {
  const { rt } = createSkillArena();
  return rt.stats.maxHp * 0.04 + 0.001;
}

describe("Chu Tước Ấn", () => {
  test("keeps accumulated damage when the seal is applied again", () => {
    const arena = createSkillArena({ school, skill: "chuTuocAn" });
    const target = arena.place(100);
    arena.runFor(0.5);
    const { status } = arena.rt.enemies;
    const stored = status.sealDamage[target.slot]!;
    status.sealAccum[target.slot] = 500;
    arena.rt.skillBar.active[0]!.cooldownSeconds = 0;
    arena.runFor(0.3);
    expect(status.sealAccum[target.slot]).toBeGreaterThanOrEqual(500);
    expect(status.sealDamage[target.slot]).toBeGreaterThan(stored);
  });

  test("-a recomputes the echo rate for the spread target's element", () => {
    const arena = createSkillArena({
      school,
      skill: "chuTuocAn",
      variantId: "chuTuocAn-a",
    });
    const marked = arena.place(100);
    const heir = arena.place(200, 0, "kim");
    arena.runFor(0.5);
    const { status, hp } = arena.rt.enemies;
    expect(status.sealEcho[marked.slot]).toBeCloseTo(0.18);
    hp[marked.slot] = 1;
    for (
      let tick = 0;
      tick < 180 && arena.rt.enemies.isAlive(marked.slot);
      tick += 1
    ) {
      arena.run(1);
    }
    expect(status.sealEcho[heir.slot]).toBeCloseTo(0.24);
  });
});

describe("skill status columns", () => {
  test("are cleared when an enemy slot is reused", () => {
    const arena = createSkillArena({ school, skill: "chuTuocAn" });
    const first = arena.place(100);
    arena.runFor(0.5);
    const { status } = arena.rt.enemies;
    expect(status.sealSeconds[first.slot]).toBeGreaterThan(0);
    arena.rt.enemies.removeAt(first.slot);
    const second = arena.place(100);
    expect(second.slot).toBe(first.slot);
    expect(status.sealSeconds[second.slot]).toBe(0);
    expect(status.sealDamage[second.slot]).toBe(0);
    expect(status.sealCast[second.slot]).toBe(0);
  });
});
