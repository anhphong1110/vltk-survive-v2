import { describe, expect, test } from "vitest";
import { ENTITY_FLAGS } from "../../../src/contracts/index.ts";
import { BOSS, hitsIn } from "../legendary.harness.ts";
import { createSkillArena } from "./newSkills.harness.ts";

describe("Lôi Trượng Trấn", () => {
  test.each([
    ["thuy", true],
    ["tho", false],
  ] as const)("numbs only Thủy targets (%s)", (element, numbed) => {
    const arena = createSkillArena({ skill: "loiTruongTran" });
    const target = arena.place(100, 0, element);
    const events = arena.runFor(1);
    expect(hitsIn(events, target.uid)).toHaveLength(1);
    const { numbSeconds } = arena.rt.enemies.status;
    expect(numbSeconds[target.slot]! > 0).toBe(numbed);
  });

  test("-a strikes three times and caps the armor shred at 30%", () => {
    const arena = createSkillArena({
      skill: "loiTruongTran",
      variantId: "loiTruongTran-a",
    });
    const target = arena.place(100);
    const events = arena.runFor(1);
    expect(hitsIn(events, target.uid)).toHaveLength(3);
    expect(arena.rt.enemies.status.armorShred[target.slot]).toBeCloseTo(0.3);
  });

  test("-b releases a wide slowing wave", () => {
    const arena = createSkillArena({
      skill: "loiTruongTran",
      variantId: "loiTruongTran-b",
    });
    arena.place(100);
    const beside = arena.place(100, 65);
    const events = arena.runFor(0.6);
    expect(hitsIn(events, beside.uid)).toHaveLength(1);
    expect(arena.rt.enemies.slowSeconds[beside.slot]).toBeGreaterThan(0);
  });
});

describe("Thiên Lôi Võng", () => {
  test("a death inside the zone chains one bolt to a nearby enemy", () => {
    const arena = createSkillArena({ skill: "thienLoiVong" });
    const dying = arena.place(100);
    const outside = arena.place(250);
    arena.rt.enemies.hp[dying.slot] = 1;
    const events = arena.runFor(2);
    expect(hitsIn(events, outside.uid)).toHaveLength(1);
  });

  test("lasts one second longer against Thủy", () => {
    const ticksAgainst = (element: "tho" | "thuy") => {
      const arena = createSkillArena({ skill: "thienLoiVong" });
      const target = arena.place(100, 0, element);
      return hitsIn(arena.runFor(5.4), target.uid).length;
    };
    expect(ticksAgainst("thuy")).toBe(ticksAgainst("tho") + 2);
  });

  test("-a widens the net and pulls enemies inward", () => {
    const arena = createSkillArena({
      skill: "thienLoiVong",
      variantId: "thienLoiVong-a",
    });
    arena.place(100);
    const edge = arena.place(230);
    const before = arena.rt.enemies.buffer.x[edge.slot]!;
    const events = arena.runFor(1.5);
    expect(hitsIn(events, edge.uid).length).toBeGreaterThan(0);
    expect(arena.rt.enemies.buffer.x[edge.slot]).toBeLessThan(before);
  });

  test("-b adds bonus hits against bosses only", () => {
    const arena = createSkillArena({
      skill: "thienLoiVong",
      variantId: "thienLoiVong-b",
    });
    const boss = arena.place(100, 0, "tho", BOSS);
    const dummy = arena.place(100, 40);
    const events = arena.runFor(2);
    expect(hitsIn(events, boss.uid)).toHaveLength(
      hitsIn(events, dummy.uid).length * 2,
    );
  });
});

describe("Ngũ Lôi Oanh Đỉnh", () => {
  function cast(variantId?: "nguLoiOanhDinh-a" | "nguLoiOanhDinh-b") {
    const arena = createSkillArena({
      skill: "nguLoiOanhDinh",
      ...(variantId ? { variantId } : {}),
    });
    const target = arena.place(100);
    arena.rt.hero.hp = 500;
    return { ...arena, target };
  }

  test.each([
    [undefined, 6, 540],
    ["nguLoiOanhDinh-a", 8, 540],
    ["nguLoiOanhDinh-b", 5, 500],
  ] as const)("%s lands %i hits", (variantId, hits, hp) => {
    const arena = cast(variantId);
    const events = arena.runFor(1.2);
    expect(hitsIn(events, arena.target.uid)).toHaveLength(hits);
    expect(arena.rt.hero.hp).toBeCloseTo(hp, 0);
  });

  test("-a stuns the struck enemies", () => {
    const arena = cast("nguLoiOanhDinh-a");
    arena.runFor(0.8);
    const flags = arena.rt.enemies.buffer.flags[arena.target.slot]!;
    expect(flags & ENTITY_FLAGS.stunned).not.toBe(0);
  });

  test("ring resonance adds one bolt", () => {
    const arena = cast();
    Object.assign(arena.rt.modifiers, { ringBonus: "tamTai" });
    const events = arena.runFor(1.2);
    expect(hitsIn(events, arena.target.uid)).toHaveLength(7);
  });
});

describe("Bàn Thạch Lôi Giáp", () => {
  function warded() {
    const arena = createSkillArena({ buffs: ["banThachLoiGiap"] });
    const attacker = arena.place(60);
    arena.castBuff();
    arena.runFor(0.5);
    return { ...arena, attacker };
  }

  test("grants armor and resists Mộc damage", () => {
    const arena = warded();
    expect(arena.rt.buffModifiers.armorBonus).toBe(18);
    expect(Math.max(...arena.rt.buffModifiers.elementResist)).toBeCloseTo(0.3);
  });

  test("reflects damage taken as a lightning nova", () => {
    const arena = warded();
    arena.rt.damageHero(200, arena.attacker.slot);
    const events = arena.runFor(0.1);
    expect(hitsIn(events, arena.attacker.uid)).toHaveLength(1);
  });
});
