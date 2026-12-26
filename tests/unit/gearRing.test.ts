import { describe, expect, test } from "vitest";
import { ELEMENTS, type ElementId } from "../../src/contracts/elements.ts";
import { GEAR_SLOTS } from "../../src/contracts/gear.ts";
import {
  evaluateGearRing,
  nextRingSlot,
  previousRingSlot,
  ringDamageMultiplier,
  type RingElements,
} from "../../src/rules/gearRing.ts";

function ring(
  weapon: ElementId | null,
  robe: ElementId | null,
  hat: ElementId | null,
  boots: ElementId | null,
  charm: ElementId | null,
): RingElements {
  return { weapon, robe, hat, boots, charm };
}

function allRings(): RingElements[] {
  const choices = [...ELEMENTS, null];
  return choices.flatMap((weapon) =>
    choices.flatMap((robe) =>
      choices.flatMap((hat) =>
        choices.flatMap((boots) =>
          choices.map((charm) => ring(weapon, robe, hat, boots, charm)),
        ),
      ),
    ),
  );
}

describe("gear ring adjacency", () => {
  test("is circular: weapon → robe → hat → boots → charm → weapon", () => {
    expect(GEAR_SLOTS.map(nextRingSlot)).toEqual([
      "robe",
      "hat",
      "boots",
      "charm",
      "weapon",
    ]);
    expect(GEAR_SLOTS.map(previousRingSlot)).toEqual([
      "charm",
      "weapon",
      "robe",
      "hat",
      "boots",
    ]);
  });
});

describe("gear ring evaluation", () => {
  test("empty ring is fully closed without bonus", () => {
    const result = evaluateGearRing(ring(null, null, null, null, null));
    expect(Object.values(result.slots)).toEqual(Array(5).fill("closed"));
    expect(Object.values(result.hiddenStatScale)).toEqual(Array(5).fill(0));
    expect(result).toMatchObject({
      openCount: 0,
      lockedCount: 0,
      bonus: null,
    });
  });

  test("reverse generation and being overcome by the next slot stay closed", () => {
    const reverse = evaluateGearRing(ring("thuy", "kim", null, null, null));
    expect(reverse.slots.robe).toBe("closed");
    const countered = evaluateGearRing(ring("moc", "kim", null, null, null));
    expect(countered.slots.robe).toBe("closed");
    expect(countered.lockedCount).toBe(0);
  });

  test("the weapon slot reads its state from the charm", () => {
    const open = evaluateGearRing(ring("kim", null, null, null, "tho"));
    expect(open.slots.weapon).toBe("open");
    expect(open.hiddenStatScale.weapon).toBe(1);
    const locked = evaluateGearRing(ring("kim", null, null, null, "hoa"));
    expect(locked.slots.weapon).toBe("locked");
  });

  test("two open slots give no bonus", () => {
    const result = evaluateGearRing(ring("kim", "thuy", "moc", null, null));
    expect(result).toMatchObject({ openCount: 2, bonus: null });
  });

  test("Tam Tài at three open slots", () => {
    const result = evaluateGearRing(ring("kim", "thuy", "moc", "hoa", null));
    expect(result).toMatchObject({
      openCount: 3,
      lockedCount: 0,
      bonus: "tamTai",
    });
  });

  test("exactly four open slots is impossible on a five-element cycle", () => {
    const openCounts = new Set(
      allRings().map((elements) => evaluateGearRing(elements).openCount),
    );
    expect([...openCounts].sort()).toEqual([0, 1, 2, 3, 5]);
  });

  test("Viên Mãn needs all five slots open", () => {
    const result = evaluateGearRing(ring("kim", "thuy", "moc", "hoa", "tho"));
    expect(Object.values(result.slots)).toEqual(Array(5).fill("open"));
    expect(Object.values(result.hiddenStatScale)).toEqual(Array(5).fill(1));
    expect(result).toMatchObject({
      openCount: 5,
      lockedCount: 0,
      bonus: "vienMan",
    });
  });

  test("Phản Xung disables the slot, halves an open previous slot and suspends the bonus", () => {
    const result = evaluateGearRing(ring("kim", "thuy", "moc", "hoa", "kim"));
    expect(result.slots.charm).toBe("locked");
    expect(result.slots.boots).toBe("open");
    expect(result.hiddenStatScale).toEqual({
      weapon: 0,
      robe: 1,
      hat: 1,
      boots: 0.5,
      charm: 0,
    });
    expect(result).toMatchObject({
      openCount: 3,
      lockedCount: 1,
      bonus: null,
    });
  });

  test("Phản Xung on the weapon halves an open charm", () => {
    const result = evaluateGearRing(ring("thuy", null, null, "hoa", "tho"));
    expect(result.slots).toMatchObject({ charm: "open", weapon: "locked" });
    expect(result.hiddenStatScale.charm).toBe(0.5);
  });

  test("Phản Xung does not affect a previous slot that is not open", () => {
    const result = evaluateGearRing(ring("kim", "moc", "tho", null, null));
    expect(result.slots).toMatchObject({ robe: "locked", hat: "locked" });
    expect(result.hiddenStatScale.robe).toBe(0);
    expect(result.lockedCount).toBe(2);
  });

  test("invariants hold for every element and empty-slot combination", () => {
    for (const elements of allRings()) {
      const result = evaluateGearRing(elements);
      const states = Object.values(result.slots);
      expect(result.openCount).toBe(states.filter((s) => s === "open").length);
      expect(result.lockedCount).toBe(
        states.filter((s) => s === "locked").length,
      );
      expect(result.bonus === "vienMan").toBe(result.openCount === 5);
      expect(result.bonus === "tamTai").toBe(
        result.lockedCount === 0 &&
          result.openCount >= 3 &&
          result.openCount < 5,
      );
      for (const slot of GEAR_SLOTS) {
        const halved =
          result.slots[slot] === "open" &&
          result.slots[nextRingSlot(slot)] === "locked";
        const fullScale = result.slots[slot] === "open" ? 1 : 0;
        expect(result.hiddenStatScale[slot]).toBe(halved ? 0.5 : fullScale);
      }
    }
  });

  test.each([
    [null, 1],
    ["tamTai", 1.05],
    ["vienMan", 1.12],
  ] as const)("damage multiplier for %s is %d", (bonus, multiplier) => {
    expect(ringDamageMultiplier(bonus)).toBe(multiplier);
  });
});
