import { describe, expect, it } from "vitest";
import {
  createRng,
  MAX_ENHANCE_LEVEL,
  seedRngState,
  type ElementId,
  type EnhanceLevel,
  type GearDefId,
  type GearInstance,
  type GearRarity,
  type SkillTag,
  type SlotEnhance,
} from "../../src/contracts/index.ts";
import {
  aggregateGearBonuses,
  drawManualOffers,
  gearTemplate,
  HUYEN_LOI_SKILL_SPECS,
  isManualEligible,
  MANUAL_SPECS,
  RARITY_COLORS,
  relicEffects,
  runModifierTotals,
  scaledBaseStats,
  setBonusIdsFor,
  skillTagsOf,
  socketCount,
} from "../../src/data/index.ts";

const NO_ENHANCE: SlotEnhance = {
  weapon: 0,
  robe: 0,
  hat: 0,
  boots: 0,
  charm: 0,
};

function item(
  defId: GearDefId,
  overrides: Partial<GearInstance> = {},
  rarity: GearRarity = "rare",
): GearInstance {
  return {
    instanceId: 1,
    defId,
    slot: gearTemplate(defId).slot,
    rarity,
    element: "tho",
    sockets: [],
    ...overrides,
  };
}

function bonuses(
  equipped: GearInstance[],
  slotEnhance: SlotEnhance = NO_ENHANCE,
) {
  return aggregateGearBonuses({
    equipped,
    slotEnhance,
    manualIds: [],
    relicId: null,
  });
}

function enhanced(slot: keyof SlotEnhance, level: EnhanceLevel): SlotEnhance {
  return { ...NO_ENHANCE, [slot]: level };
}

describe("rarity", () => {
  it("colours uncommon blue, rare gold and legendary in two tones", () => {
    expect(RARITY_COLORS.uncommon.frame).toBe("#4F8DFF");
    expect(RARITY_COLORS.rare.frame).toBe("#FFD05B");
    expect(RARITY_COLORS.legendary.inner).toBe("#E5484D");
    expect(RARITY_COLORS.legendary.frame).not.toBe("#E5484D");
    const frames = [
      RARITY_COLORS.common,
      RARITY_COLORS.uncommon,
      RARITY_COLORS.rare,
    ].map((color) => color.frame);
    expect(new Set(frames).size).toBe(3);
  });

  it("gives rare gear one socket in zones 1-2 and two in zones 3-4", () => {
    expect(([1, 2, 3, 4] as const).map((z) => socketCount("rare", z))).toEqual([
      1, 1, 2, 2,
    ]);
  });
});

describe("gear stat scaling", () => {
  it("scales only base stats by rarity and enhancement", () => {
    const sword = item("gear:thietKiem", {
      sockets: ["hoa-2", null],
      reforgedStat: { stat: "attackSpeedPct", value: 0.05 },
    });
    const slotEnhance = enhanced("weapon", 3);
    const scaled = 0.24 * 1.5 * 1.25;
    expect(scaledBaseStats(sword, slotEnhance)[0]!.value).toBeCloseTo(scaled);

    const robe = item("gear:voBao", { element: "hoa" });
    const { stats } = bonuses([sword, robe], slotEnhance);
    expect(stats.damagePct).toBeCloseTo(scaled + 0.09);
    expect(stats.attackSpeedPct).toBeCloseTo(0.05);
  });

  it("adds a hidden stat only while its ring slot is open", () => {
    const pair = (element: ElementId) =>
      bonuses([
        item("gear:thietKiem", { element: "kim" }),
        { ...item("gear:voBao", { element }), instanceId: 2 },
      ]).stats.maxHp;
    expect(pair("thuy")).toBeCloseTo(40 * 1.5 + 25);
    expect(pair("kim")).toBeCloseTo(40 * 1.5);
  });

  it("grants the +8 resonance of each slot", () => {
    const max = MAX_ENHANCE_LEVEL as EnhanceLevel;
    const all: SlotEnhance = {
      weapon: max,
      robe: max,
      hat: max,
      boots: max,
      charm: max,
    };
    const result = bonuses([], all);
    expect(result.resonance).toEqual({
      mainTagDamagePct: 0.15,
      maxHpPct: 0.15,
      shieldPct: 0.15,
      critDamagePct: 0.15,
      radiusPct: 0.1,
    });
    expect(result.stats.critChance).toBeCloseTo(0.06);
    expect(result.stats.attackSpeedPct).toBeCloseTo(0.1);
    expect(result.runModifiers.dashCooldownPct).toBeCloseTo(-0.15);
    expect(result.runModifiers.buffCooldownPct).toBeCloseTo(-0.12);
    expect(bonuses([], enhanced("robe", 7)).resonance.maxHpPct).toBe(0);
  });
});

describe("gear sets", () => {
  const pieces = [
    "gear:huyenVuGiap",
    "gear:huyenVuKhoi",
    "gear:huyenVuNgoa",
    "gear:huyenVuAn",
  ] as const;

  it("activates the 2 and 4 piece bonuses by count", () => {
    const equipped = pieces.map((defId) => item(defId));
    expect(setBonusIdsFor(equipped.slice(0, 1))).toEqual([]);
    expect(setBonusIdsFor(equipped.slice(0, 3))).toEqual(["huyenVu-2"]);
    expect(setBonusIdsFor(equipped)).toEqual(["huyenVu-2", "huyenVu-4"]);
    const two = bonuses(equipped.slice(0, 2));
    expect(two.stats.armor).toBeCloseTo(12 + 6);
    expect(two.stats.maxHp).toBeCloseTo((30 + 20) * 1.5 + 40);
    expect(two.effects.some((e) => e.kind === "triggered")).toBe(false);
    expect(
      bonuses(equipped).effects.filter((e) => e.kind === "triggered"),
    ).toHaveLength(2);
  });

  it("reports legendary effects, rare tag passives and weapon element", () => {
    const result = bonuses([
      item("gear:canLongVan", { element: "hoa" }, "legendary"),
      item("gear:nonLa"),
      item("gear:voBao", {}, "uncommon"),
    ]);
    expect(result.legendaryEffectIds).toEqual(["canLongVan"]);
    expect(result.weaponElement).toBe("hoa");
    expect(
      result.effects.filter((effect) => effect.kind === "tagDamage"),
    ).toEqual([{ kind: "tagDamage", tag: "projectile", damagePct: 0.12 }]);
  });
});

describe("manual draws", () => {
  const sectTags = skillTagsOf(HUYEN_LOI_SKILL_SPECS);
  const learnedTags = new Set<SkillTag>(["chain", "element"]);
  const draw = (seed: number, owned: `manual:${string}`[] = []) =>
    drawManualOffers(
      { owned, learnedTags, sectTags },
      createRng(seedRngState(seed, "loot")),
    );

  it("counts only the chosen variant of a learned skill", () => {
    const [lienLoi] = HUYEN_LOI_SKILL_SPECS;
    expect([...skillTagsOf([lienLoi!], [])]).toEqual(["chain", "element"]);
    expect([...skillTagsOf([lienLoi!], ["lienLoi-b"])]).toEqual([
      "chain",
      "element",
      "multi-hit",
      "single",
    ]);
  });

  it("offers three distinct eligible unowned manuals", () => {
    const owned = ["manual:lienHoanQuyet"] as const;
    for (let seed = 1; seed <= 200; seed += 1) {
      const offers = draw(seed, [...owned]);
      expect(new Set(offers).size).toBe(3);
      for (const id of offers) {
        expect(owned).not.toContain(id);
        const manual = MANUAL_SPECS.find((spec) => spec.id === id)!;
        expect(isManualEligible(manual, learnedTags)).toBe(true);
      }
    }
  });

  it("weighs universal manuals lower than tagged ones", () => {
    const seen = new Map<string, number>();
    for (let seed = 1; seed <= 4000; seed += 1) {
      for (const id of draw(seed)) seen.set(id, (seen.get(id) ?? 0) + 1);
    }
    expect(seen.get("manual:quyTucCong")!).toBeLessThan(
      seen.get("manual:lienHoanQuyet")!,
    );
  });

  it("backfills from the sect tags when too few are eligible", () => {
    const owned = MANUAL_SPECS.filter((manual) =>
      isManualEligible(manual, learnedTags),
    ).map((manual) => manual.id);
    const offers = draw(7, owned);
    expect(offers).toHaveLength(3);
    for (const id of offers) {
      expect(owned).not.toContain(id);
      const manual = MANUAL_SPECS.find((spec) => spec.id === id)!;
      expect(manual.requiredTags.some((tag) => sectTags.has(tag))).toBe(true);
    }
  });
});

describe("relics", () => {
  it("applies both the benefit and the drawback", () => {
    const totals = runModifierTotals(relicEffects("relic:hoLoGom"));
    expect(totals.waveHealPct).toBeCloseTo(0.2);
    expect(totals.shopPricePct).toBeCloseTo(0.06);
    expect(relicEffects(null)).toEqual([]);
  });

  it("merges manual and relic stats into the aggregate", () => {
    const result = aggregateGearBonuses({
      equipped: [],
      slotEnhance: NO_ENHANCE,
      manualIds: ["manual:thietBoSam"],
      relicId: "relic:tuiGioRach",
    });
    expect(result.stats.armor).toBe(10);
    expect(result.runModifiers.buffCooldownPct).toBeCloseTo(-0.12);
    expect(result.runModifiers.dashCooldownPct).toBeCloseTo(0.2);
  });
});
