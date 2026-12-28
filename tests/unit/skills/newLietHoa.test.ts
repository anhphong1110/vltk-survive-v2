import { describe, expect, test } from "vitest";
import { ELEMENTS } from "../../../src/contracts/index.ts";
import { BOSS, hitsIn } from "../legendary.harness.ts";
import { createSkillArena } from "./newSkills.harness.ts";

const school = "lietHoa";

describe("Hỏa Liêm Trảm", () => {
  test.each([
    ["kim", 2],
    ["tho", 1],
  ] as const)("burn stacks against %s reach %i", (element, stacks) => {
    const arena = createSkillArena({ school, skill: "hoaLienTram" });
    const target = arena.place(80, 0, element);
    arena.runFor(2.4);
    const { scorch, scorchStacks } = arena.rt.enemies.status;
    expect(scorch.ticks[target.slot]).toBeGreaterThan(0);
    expect(scorchStacks[target.slot]).toBe(stacks);
  });

  test("-a sweeps twice across a half circle", () => {
    const arena = createSkillArena({
      school,
      skill: "hoaLienTram",
      variantId: "hoaLienTram-a",
    });
    arena.place(80);
    const side = arena.place(0, 90);
    const events = arena.runFor(0.6);
    expect(hitsIn(events, side.uid)).toHaveLength(2);
  });

  test("-b hits armored enemies harder", () => {
    const firstHit = (armor: number) => {
      const arena = createSkillArena({
        school,
        skill: "hoaLienTram",
        variantId: "hoaLienTram-b",
      });
      const target = arena.place(100);
      arena.rt.enemies.armor[target.slot] = armor;
      return hitsIn(arena.runFor(0.6), target.uid)[0]!.amount;
    };
    expect(firstHit(25) / firstHit(24)).toBeGreaterThan(1.25);
  });
});

describe("Chu Tước Ấn", () => {
  test.each([
    [undefined, "tho", 1.2, 180],
    [undefined, "kim", 1.2, 240],
    ["chuTuocAn-b", "tho", 0.8, 280],
  ] as const)(
    "%s on %s detonates after %fs with the stored damage",
    (variantId, element, delay, echo) => {
      const arena = createSkillArena({
        school,
        skill: "chuTuocAn",
        ...(variantId ? { variantId } : {}),
      });
      const target = arena.place(100, 0, element);
      expect(hitsIn(arena.runFor(delay), target.uid)).toHaveLength(0);
      arena.rt.enemies.status.sealAccum[target.slot] = 1000;
      const hits = hitsIn(arena.runFor(0.5), target.uid);
      expect(hits).toHaveLength(2);
      expect(hits[1]!.amount).toBeCloseTo(echo, 0);
    },
  );

  test("-a spreads the seal from a dying target", () => {
    const arena = createSkillArena({
      school,
      skill: "chuTuocAn",
      variantId: "chuTuocAn-a",
    });
    const marked = arena.place(100);
    const others = [arena.place(200), arena.place(100, 100)];
    arena.runFor(0.5);
    arena.rt.enemies.hp[marked.slot] = 1;
    const events = arena.runFor(3);
    for (const other of others) {
      expect(hitsIn(events, other.uid)).toHaveLength(1);
    }
  });
});

describe("Dương Viêm Hộ Tâm", () => {
  test("grants Fire lifesteal and resists Thủy", () => {
    const arena = createSkillArena({
      school,
      skill: "hoaLienTram",
      buffs: ["duongViemHoTam"],
    });
    arena.place(80);
    arena.rt.hero.hp = 500;
    arena.castBuff();
    arena.runFor(1);
    const { fireLifeSteal, elementResist } = arena.rt.buffModifiers;
    expect(fireLifeSteal).toBeCloseTo(0.06);
    expect(elementResist[ELEMENTS.indexOf("thuy")]).toBeCloseTo(0.25);
    expect(arena.rt.hero.hp).toBeGreaterThan(500);
  });

  test("knocks enemies back once the hero is below 40% HP", () => {
    const arena = createSkillArena({ school, buffs: ["duongViemHoTam"] });
    const near = arena.place(60);
    arena.castBuff();
    arena.runFor(0.5);
    const { x } = arena.rt.enemies.buffer;
    const before = x[near.slot]!;
    arena.rt.hero.hp = 300;
    arena.runFor(0.1);
    expect(x[near.slot]).toBeCloseTo(before + 90, 0);
  });
});

describe("Cửu Dương Liên Hoa", () => {
  function bloom(
    variantId?: "cuuDuongLienHoa-a" | "cuuDuongLienHoa-b",
    element: "kim" | "tho" = "tho",
    kind?: typeof BOSS,
  ) {
    const arena = createSkillArena({
      school,
      skill: "cuuDuongLienHoa",
      ...(variantId ? { variantId } : {}),
    });
    const orbit = variantId === "cuuDuongLienHoa-b" ? 65 : 105;
    const target = arena.place(orbit, 0, element, kind);
    return { ...arena, target };
  }

  function carriers(arena: ReturnType<typeof bloom>): number {
    const { passive, count } = arena.rt.projectiles;
    return passive.slice(0, count).filter((flag) => flag === 1).length;
  }

  test.each([
    [undefined, 4],
    ["cuuDuongLienHoa-a", 6],
    ["cuuDuongLienHoa-b", 3],
  ] as const)("%s orbits %i lotuses that leave fire", (variantId, lotuses) => {
    const arena = bloom(variantId);
    const events = arena.runFor(1.5);
    expect(carriers(arena)).toBe(lotuses);
    expect(arena.rt.fields.count).toBeGreaterThan(0);
    expect(hitsIn(events, arena.target.uid).length).toBeGreaterThan(0);
  });

  test("fire trails linger longer against Kim", () => {
    const longest = (element: "kim" | "tho") => {
      const arena = bloom(undefined, element);
      arena.runFor(1);
      const { durationSeconds, count } = arena.rt.fields;
      return Math.max(...durationSeconds.slice(0, count));
    };
    expect(longest("kim") - longest("tho")).toBeCloseTo(0.8, 1);
  });

  test("-a releases sparks when the lotuses fade", () => {
    const arena = bloom("cuuDuongLienHoa-a");
    let sparks = 0;
    for (let tick = 0; tick < 330; tick += 1) {
      arena.run(1);
      const { count } = arena.rt.projectiles;
      sparks = Math.max(sparks, count - carriers(arena));
    }
    expect(sparks).toBeGreaterThan(0);
  });

  test("-b shields the hero on boss hits up to 12% Max HP", () => {
    const arena = bloom("cuuDuongLienHoa-b", "tho", BOSS);
    arena.runFor(5);
    expect(arena.rt.hero.shield).toBeGreaterThan(0);
    expect(arena.rt.hero.shield).toBeLessThanOrEqual(120.001);
  });
});
