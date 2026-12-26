import { describe, expect, test } from "vitest";
import type { DamagePacket } from "../../src/contracts/combat.ts";
import { affixBit } from "../../src/contracts/enemies.ts";
import { createRng, seedRngState } from "../../src/contracts/rng.ts";
import {
  resolveDamage,
  type DamageModifiers,
  type DamageTarget,
} from "../../src/rules/damage.ts";

const PACKET: DamagePacket = {
  amount: 100,
  element: "tho",
  armorPen: 0,
  critChance: 0,
  critMultiplier: 1.5,
  aoeRadius: 75,
  tags: ["aoe"],
};
const MODIFIERS: DamageModifiers = {
  skillScale: 1,
  tagBonuses: [],
  elementMultiplier: 1,
};
const TARGET: DamageTarget = { armor: 0, affixMask: 0, falloffMultiplier: 1 };
const TAN_KHI = affixBit("tanKhi");

function combatRng(seed = 1) {
  return createRng(seedRngState(seed, "combat"));
}

function hit(
  packet: Partial<DamagePacket> = {},
  target: Partial<DamageTarget> = {},
  modifiers: Partial<DamageModifiers> = {},
) {
  return resolveDamage(
    { amount: 0, critical: false },
    { ...PACKET, ...packet },
    { ...MODIFIERS, ...modifiers },
    { ...TARGET, ...target },
    combatRng(),
  );
}

describe("resolveDamage", () => {
  test("multiplies skill scale, matching tag bonuses, element and falloff", () => {
    const outcome = hit(
      { tags: ["aoe", "nova"] },
      { falloffMultiplier: 0.8 },
      {
        skillScale: 2,
        elementMultiplier: 1.25,
        tagBonuses: [
          { tag: "aoe", effectPct: 0.1 },
          { tag: "nova", effectPct: 0.2 },
          { tag: "chain", effectPct: 5 },
        ],
      },
    );

    expect(outcome.amount).toBeCloseTo(100 * 2 * 1.3 * 1.25 * 0.8, 8);
  });

  test("mitigates by armor after armor penetration", () => {
    expect(hit({}, { armor: 100 }).amount).toBeCloseTo(50, 8);
    expect(hit({ armorPen: 0.5 }, { armor: 100 }).amount).toBeCloseTo(
      100 / 1.5,
      8,
    );
    expect(hit({ armorPen: 2 }, { armor: 100 }).amount).toBe(100);
  });

  test.each<[string, Partial<DamagePacket>, number]>([
    ["single target", { aoeRadius: null, tags: ["single"] }, 0.2],
    ["radius below 60", { aoeRadius: 59 }, 0.2],
    ["radius 60", { aoeRadius: 60 }, 0],
    ["chain", { aoeRadius: null, tags: ["chain"] }, 0],
  ])("grants narrow armor pen: %s", (_name, packet, bonusPen) => {
    expect(hit(packet, { armor: 100 }).amount).toBeCloseTo(
      10000 / (100 + 100 * (1 - bonusPen)),
      8,
    );
  });

  test("applies Tan Khi only to AOE wider than 90 su", () => {
    const dispersed = { affixMask: TAN_KHI };

    expect(hit({ aoeRadius: 90 }, dispersed).amount).toBe(100);
    expect(hit({ aoeRadius: 91 }, dispersed).amount).toBeCloseTo(78, 8);
    expect(
      hit({ aoeRadius: 91 }, { affixMask: affixBit("hoGiap") }).amount,
    ).toBe(100);
    expect(
      hit({ aoeRadius: 91, tags: ["pierce"] }, dispersed).amount,
    ).toBe(100);
  });

  test("rolls crits deterministically from the combat stream", () => {
    const roll = (seed: number) => {
      const rng = combatRng(seed);
      const outcome = { amount: 0, critical: false };
      return Array.from({ length: 200 }, () => {
        resolveDamage(
          outcome,
          { ...PACKET, critChance: 0.3 },
          MODIFIERS,
          TARGET,
          rng,
        );
        expect(outcome.amount).toBe(outcome.critical ? 150 : 100);
        return outcome.critical;
      });
    };
    const reference = combatRng(7);
    const expected = Array.from(
      { length: 200 },
      () => reference.nextFloat() < 0.3,
    );

    expect(roll(7)).toEqual(expected);
    expect(expected).toContain(true);
    expect(expected).toContain(false);
  });

  test("consumes one combat draw even when crit is impossible", () => {
    const rng = combatRng();
    const reference = combatRng();

    resolveDamage(
      { amount: 0, critical: false },
      PACKET,
      MODIFIERS,
      TARGET,
      rng,
    );
    reference.nextFloat();

    expect(rng.snapshot()).toEqual(reference.snapshot());
  });

  test("keeps sub-1 damage unfloored", () => {
    expect(hit({ amount: 0.5 }, { armor: 10_000 }).amount).toBeCloseTo(
      0.5 / 101,
      12,
    );
    expect(hit({ amount: 0 }).amount).toBe(0);
  });

  test("clamps negative damage to zero", () => {
    expect(hit({ amount: -5 }).amount).toBe(0);
  });
});
