import { describe, expect, test } from "vitest";
import {
  ENHANCE_STEPS,
  GEAR_SLOTS,
  goldBudget,
  potionPurchaseCap,
  POTIONS,
  STAT_SHOP_CAPS,
  xpToNext,
  ZONES,
  type EnhanceLevel,
  type GearInstance,
  type SlotEnhance,
} from "../../src/contracts/index.ts";
import {
  applyProgressionFloor,
  canSocketGem,
  cumulativeGoldBudget,
  DEMAND_RATIO_RANGE,
  demandRatio,
  elementChangeCost,
  enhanceBonusPct,
  enhanceResonance,
  enhanceTotalCost,
  gearSellValue,
  gearUpgradeNetCost,
  GOLD_SINKS,
  P50_DEMAND_PLAN,
  potionCost,
  potionStats,
  progressionFloor,
  quoteElementChange,
  quoteEnhance,
  quoteGear,
  quoteGem,
  quoteGemRemoval,
  quotePotion,
  quoteReforge,
  quoteReroll,
  reforgeCost,
  rerollCost,
  sinkDemand,
  usableGold,
} from "../../src/rules/economy.ts";

const RICH = 100_000;
const WAVES = Array.from({ length: 30 }, (_, index) => index + 1);
const LEVELS: readonly EnhanceLevel[] = [0, 1, 2, 3, 4, 5, 6, 7, 8];
const NO_ENHANCE: SlotEnhance = {
  weapon: 0,
  robe: 0,
  hat: 0,
  boots: 0,
  charm: 0,
};

function gear(overrides: Partial<GearInstance> = {}): GearInstance {
  return {
    instanceId: 1,
    defId: "gear:test",
    slot: "weapon",
    rarity: "rare",
    element: "tho",
    sockets: ["kim-1", null],
    ...overrides,
  };
}

const ok = (cost: number) => ({ ok: true, cost });
const rejected = (reason: string) => ({ ok: false, reason });

describe("gold income", () => {
  test("30 waves total 11,895g with 9,605g usable at p50", () => {
    expect(cumulativeGoldBudget()).toBe(11_895);
    expect(usableGold()).toBe(9605);
  });

  test("the budget grows 20g a wave with a 15% boss discount", () => {
    for (const wave of WAVES) {
      const linear = 120 + 20 * (wave - 1);
      const expected = wave % 5 === 0 ? Math.round(linear * 0.85) : linear;
      expect(cumulativeGoldBudget(wave)).toBe(
        (wave === 1 ? 0 : cumulativeGoldBudget(wave - 1)) + expected,
      );
    }
    expect(() => cumulativeGoldBudget(31)).toThrow(RangeError);
  });

  test("the progression floor only tops up players below it", () => {
    for (const wave of WAVES) {
      const floor = progressionFloor(wave);
      expect(floor.gold).toBe(Math.round(goldBudget(wave) * 0.6));
      expect(floor.xp).toBe(Math.round(xpToNext(wave) * 0.6));
      expect(applyProgressionFloor(wave, { gold: 0, xp: 0 })).toEqual(floor);
      const above = { gold: floor.gold + 1, xp: floor.xp + 1 };
      expect(applyProgressionFloor(wave, above)).toEqual(above);
    }
  });
});

describe("sink 1: gear and rerolls", () => {
  test("prices, resale and net upgrade cost", () => {
    expect(quoteGear("common", 1, 100)).toEqual(ok(100));
    expect(quoteGear("uncommon", 1, RICH)).toEqual(ok(240));
    expect(quoteGear("rare", 1, 479)).toEqual(rejected("notEnoughGold"));
    expect(gearSellValue("legendary")).toBe(340);
    expect(gearUpgradeNetCost(null, "rare")).toBe(480);
    expect(gearUpgradeNetCost("uncommon", "legendary")).toBe(850 - 96);
  });

  test("legendary gear unlocks at wave 10", () => {
    expect(quoteGear("legendary", 9, RICH)).toEqual(rejected("zoneLocked"));
    expect(quoteGear("legendary", 10, RICH)).toEqual(ok(850));
  });

  test("rerolls climb by 20g", () => {
    expect([0, 1, 2].map(rerollCost)).toEqual([40, 60, 80]);
    expect(quoteReroll(2, 79)).toEqual(rejected("notEnoughGold"));
  });
});

describe("sink 2: slot enhancement", () => {
  test("bonus and cost accumulate to +46% for 4,390g", () => {
    expect(LEVELS.map((level) => Math.round(enhanceBonusPct(level) * 100)))
      .toEqual([0, 10, 18, 24, 29, 33, 37, 41, 46]);
    expect(enhanceTotalCost(5)).toBe(1490);
    expect(enhanceTotalCost(8)).toBe(4390);
  });

  test("each percent costs more than the one before", () => {
    const rates = ENHANCE_STEPS.map((step) => step.cost / step.bonusPct);
    for (let index = 1; index < 7; index += 1) {
      expect(rates[index]).toBeGreaterThan(rates[index - 1]!);
    }
  });

  test("+6 needs zone 3 and +8 is the cap", () => {
    expect(quoteEnhance(4, 1, RICH)).toEqual(ok(600));
    expect(quoteEnhance(5, 2, RICH)).toEqual(rejected("zoneLocked"));
    expect(quoteEnhance(5, 3, RICH)).toEqual(ok(750));
    expect(quoteEnhance(7, 4, 1199)).toEqual(rejected("notEnoughGold"));
    expect(quoteEnhance(8, 4, RICH)).toEqual(rejected("capReached"));
  });

  test.each(GEAR_SLOTS)("%s at +8 adds one 10%% tag resonance", (slot) => {
    expect(enhanceResonance({ ...NO_ENHANCE, [slot]: 7 }, "chain")).toBeNull();
    expect(enhanceResonance({ ...NO_ENHANCE, [slot]: 8 }, "chain")).toEqual({
      tag: "chain",
      effectPct: 0.1,
    });
  });
});

describe("sink 3: gems", () => {
  test("gem tiers unlock by zone", () => {
    expect(quoteGem(1, 1, RICH)).toEqual(ok(150));
    expect(quoteGem(2, 1, RICH)).toEqual(rejected("zoneLocked"));
    expect(quoteGem(2, 2, RICH)).toEqual(ok(320));
    expect(quoteGem(3, 2, RICH)).toEqual(rejected("zoneLocked"));
    expect(quoteGem(3, 3, 549)).toEqual(rejected("notEnoughGold"));
  });

  test("only empty sockets accept and only filled ones are removed", () => {
    expect([0, 1, 2].map((index) => canSocketGem(gear(), index))).toEqual([
      false,
      true,
      false,
    ]);
    expect(quoteGemRemoval(gear(), 0, RICH)).toEqual(ok(60));
    expect(quoteGemRemoval(gear(), 1, RICH)).toEqual(rejected("invalidTarget"));
    expect(quoteGemRemoval(gear(), 2, RICH)).toEqual(rejected("invalidTarget"));
  });
});

describe("sink 4: forge", () => {
  test("element changes cost 120, 200 then stay at 280", () => {
    expect([0, 1, 2, 3].map(elementChangeCost)).toEqual([120, 200, 280, 280]);
    expect(quoteElementChange(gear(), "hoa", 1, RICH)).toEqual(ok(200));
    expect(quoteElementChange(gear(), "tho", 0, RICH)).toEqual(
      rejected("invalidTarget"),
    );
  });

  test("reforging climbs by 40g and needs a reforge line", () => {
    expect([0, 1, 2].map(reforgeCost)).toEqual([100, 140, 180]);
    expect(quoteReforge(gear(), 1, false, RICH)).toEqual(ok(140));
    expect(quoteReforge(gear(), 0, true, RICH)).toEqual(
      rejected("reforgePending"),
    );
    expect(
      quoteReforge(gear({ rarity: "common" }), 0, false, RICH),
    ).toEqual(rejected("invalidTarget"));
  });
});

describe("sink 5: stat shop", () => {
  test("each purchase costs 30% more", () => {
    expect([0, 1, 2, 3, 4, 5].map((n) => potionCost("lucDan", n))).toEqual([
      100, 130, 169, 220, 286, 371,
    ]);
    expect(potionCost("tamDan", 1)).toBe(143);
  });

  test.each(POTIONS)("%s respects zone and hard caps", (potion) => {
    for (const zone of ZONES) {
      const cap = potionPurchaseCap(potion, zone);
      expect(quotePotion(potion, cap - 1, zone, RICH).ok).toBe(true);
      expect(quotePotion(potion, cap, zone, RICH)).toEqual(
        rejected(
          cap === STAT_SHOP_CAPS[potion] ? "capReached" : "zoneLocked",
        ),
      );
    }
  });

  test("potion counts become stat lines", () => {
    const stats = potionStats(P50_DEMAND_PLAN.potions);
    expect(stats.map((line) => line.stat)).toEqual([
      "damagePct",
      "attackSpeedPct",
      "critChance",
      "maxHp",
      "armor",
    ]);
    [0.2, 0.2, 0.06, 60, 2].forEach((value, index) => {
      expect(stats[index]!.value).toBeCloseTo(value, 10);
    });
  });
});

describe("demand against usable gold", () => {
  test("each sink matches the GDD spend estimate", () => {
    expect(sinkDemand()).toEqual({
      gear: 2890,
      enhance: 4880,
      gems: 1700,
      forge: 1000,
      potions: 1788,
    });
  });

  test("the p50 plan demands 118-135% of usable gold", () => {
    const demand = sinkDemand();
    const total = GOLD_SINKS.reduce((sum, sink) => sum + demand[sink], 0);
    expect(demandRatio()).toBeCloseTo(total / 9605, 10);
    expect(demandRatio()).toBeGreaterThanOrEqual(DEMAND_RATIO_RANGE.min);
    expect(demandRatio()).toBeLessThanOrEqual(DEMAND_RATIO_RANGE.max);
  });

  test("the p50 plan stays within level and potion caps", () => {
    for (const slot of GEAR_SLOTS) {
      expect(P50_DEMAND_PLAN.enhance[slot]).toBeLessThanOrEqual(8);
    }
    for (const potion of POTIONS) {
      expect(P50_DEMAND_PLAN.potions[potion]).toBeLessThanOrEqual(
        STAT_SHOP_CAPS[potion],
      );
    }
  });
});
