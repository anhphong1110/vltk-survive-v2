import { describe, expect, test } from "vitest";
import {
  ELEMENTS,
  GEAR_PRICES,
  GEM_TIER_SPECS,
  seedRngStreamStates,
  zoneOfWave,
  type GearRarity,
  type RunState,
  type ShopOffer,
} from "../../src/contracts/index.ts";
import { LEGENDARY_TEMPLATE_SPECS } from "../../src/data/gear/legendaryTemplates.ts";
import {
  buyPotion,
  buyShopOffer,
  canBuyPotion,
  canBuyShopOffer,
  canRerollShop,
  canSellGear,
  createShopState,
  gearResaleValue,
  legendaryShopLock,
  nextRerollPrice,
  openShop,
  potionShopInfo,
  rarityDropRates,
  rerollShop,
  sellGear,
  SHOP_GEAR_OFFER_COUNT,
  SHOP_GEM_OFFER_COUNT,
  socketCount,
} from "../../src/rules/index.ts";
import {
  changedStreams,
  deepFreeze,
  gearItem,
  runState,
  SEED,
} from "./runState.fixtures.ts";

function offersOf(state: RunState): readonly ShopOffer[] {
  return state.shop!.offers;
}

function sweep(
  wave: number,
  overrides: Partial<RunState> = {},
): readonly ShopOffer[] {
  return Array.from({ length: 300 }, (_, seed) =>
    offersOf(
      createShopState(
        runState({ wave, rng: seedRngStreamStates(seed), ...overrides }),
      ),
    ),
  ).flat();
}

function gearOffers(offers: readonly ShopOffer[]) {
  return offers.flatMap((offer) => (offer.kind === "gear" ? [offer] : []));
}

function stockedShop(overrides: Partial<RunState> = {}): RunState {
  return runState({
    wave: 3,
    shop: {
      rerollCount: 0,
      offers: [
        { kind: "gear", gear: gearItem(7), price: 480, sold: false },
        { kind: "gem", gemId: "kim-1", price: 150, sold: false },
        {
          kind: "gear",
          gear: gearItem(8, {
            defId: "gear:canLongVan",
            rarity: "legendary",
          }),
          price: 850,
          sold: false,
        },
        { kind: "gem", gemId: "moc-3", price: 550, sold: false },
      ],
    },
    ...overrides,
  });
}

describe("shop offers", () => {
  test("stocks gear and gems using only the shop stream", () => {
    const before = deepFreeze(runState({ nextGearInstanceId: 5 }));
    const after = createShopState(before);
    const offers = offersOf(after);
    const gear = gearOffers(offers);

    expect(changedStreams(before, after)).toEqual(["shop"]);
    expect(gear).toHaveLength(SHOP_GEAR_OFFER_COUNT);
    expect(offers).toHaveLength(SHOP_GEAR_OFFER_COUNT + SHOP_GEM_OFFER_COUNT);
    expect(gear.map((offer) => offer.gear.instanceId)).toEqual([5, 6, 7, 8]);
    expect(after.nextGearInstanceId).toBe(9);
    expect(after.shop!.rerollCount).toBe(0);
    expect(createShopState(before)).toEqual(after);
  });

  test("interpolates rarity rates across the four zones", () => {
    expect(rarityDropRates(1)).toEqual({
      common: 0.7,
      uncommon: 0.25,
      rare: 0.05,
      legendary: 0,
    });
    expect(rarityDropRates(2).common).toBeCloseTo(0.5);
    expect(rarityDropRates(2).rare).toBeCloseTo(0.16);
    expect(rarityDropRates(4).legendary).toBeCloseTo(0.17);
  });

  test.each([1, 9, 10, 16, 24, 30])(
    "respects zone rules for offers at wave %i",
    (wave) => {
      const zone = zoneOfWave(wave);
      const offers = sweep(wave);
      for (const offer of offers) {
        expect(offer.sold).toBe(false);
        if (offer.kind === "gem") {
          const tier = Number(offer.gemId.split("-")[1]) as 1 | 2 | 3;
          expect(GEM_TIER_SPECS[tier].minZone).toBeLessThanOrEqual(zone);
          expect(offer.price).toBe(GEM_TIER_SPECS[tier].cost);
          continue;
        }
        const { rarity, element, sockets } = offer.gear;
        expect(offer.price).toBe(GEAR_PRICES[rarity]);
        expect(ELEMENTS).toContain(element);
        expect(sockets).toEqual(Array(socketCount(rarity, zone)).fill(null));
      }
      const rarities = new Set(
        gearOffers(offers).map((offer) => offer.gear.rarity),
      );
      expect(rarities.has("legendary")).toBe(wave >= 10);
    },
  );

  test("never offers a legendary whose effect is equipped", () => {
    const owned = gearItem(1, {
      defId: "gear:canLongVan",
      rarity: "legendary",
    });
    const offered = gearOffers(
      sweep(30, {
        gear: [owned],
        nextGearInstanceId: 2,
        equipped: { ...runState().equipped, weapon: 1 },
      }),
    ).map((offer) => offer.gear.defId);
    expect(offered).not.toContain("gear:canLongVan");
    const legendaryIds = LEGENDARY_TEMPLATE_SPECS.map((spec) => spec.defId);
    expect(offered.some((id) => legendaryIds.includes(id))).toBe(true);
  });

  test("never stocks the same legendary twice in one roll", () => {
    let multiLegendaryStocks = 0;
    for (let seed = 0; seed < 1000; seed += 1) {
      const state = runState({ wave: 30, rng: seedRngStreamStates(seed) });
      const defIds = gearOffers(offersOf(createShopState(state)))
        .filter((offer) => offer.gear.rarity === "legendary")
        .map((offer) => offer.gear.defId);
      expect(new Set(defIds).size).toBe(defIds.length);
      if (defIds.length > 1) multiLegendaryStocks += 1;
    }
    expect(multiLegendaryStocks).toBeGreaterThan(0);
  });

  test("shows the legendary lock before wave 10", () => {
    expect(legendaryShopLock(9)).toEqual({
      locked: true,
      minWave: 10,
      reason: "zoneLocked",
    });
    expect(legendaryShopLock(10)).toEqual({
      locked: false,
      minWave: 10,
      reason: null,
    });
  });
});

describe("opening the shop", () => {
  test("stocks once and keeps it across a forge visit", () => {
    const fresh = deepFreeze(runState({ nextGearInstanceId: 5 }));
    const opened = openShop(fresh);
    expect(opened).toEqual(createShopState(fresh));
    expect(changedStreams(fresh, opened)).toEqual(["shop"]);

    const rerolled = rerollShop(opened).state;
    const bought = buyShopOffer(rerolled, 0).state;
    const forge = deepFreeze<RunState>({ ...bought, phase: "forge" });
    expect(openShop(forge)).toBe(forge);
    const back = openShop({ ...forge, phase: "shop" });
    expect(back.shop!.offers).toEqual(bought.shop!.offers);
    expect(back.shop!.rerollCount).toBe(1);
    expect(back.rng.shop).toEqual(rerolled.rng.shop);
    expect(back.nextGearInstanceId).toBe(rerolled.nextGearInstanceId);
  });
});

describe("rerolling", () => {
  test("charges 40, 60, 80 and touches only the shop stream", () => {
    let state = createShopState(runState());
    for (const price of [40, 60, 80]) {
      expect(nextRerollPrice(state.shop!, null)).toBe(price);
      expect(canRerollShop(state)).toEqual({ ok: true, cost: price });
      const result = rerollShop(deepFreeze(state));
      expect(result.ok).toBe(true);
      expect(changedStreams(state, result.state)).toEqual(["shop"]);
      expect(result.state.gold).toBe(state.gold - price);
      expect(result.state.goldSpent).toBe(state.goldSpent + price);
      expect(result.state.shop!.offers).not.toEqual(state.shop!.offers);
      state = result.state;
    }
    expect(state.shop!.rerollCount).toBe(3);
  });

  test("refuses without gold or without a shop", () => {
    const poor = createShopState(runState({ gold: 39 }));
    expect(canRerollShop(poor)).toEqual({
      ok: false,
      reason: "notEnoughGold",
      cost: 40,
    });
    const rejected = rerollShop(poor);
    expect(rejected.state).toBe(poor);
    expect(rejected.events).toEqual([
      {
        type: "commandRejected",
        command: "rerollShop",
        reason: "notEnoughGold",
      },
    ]);
    expect(canRerollShop(runState())).toEqual({
      ok: false,
      reason: "invalidTarget",
    });
  });

  test("applies the relic price modifiers", () => {
    const cheap = createShopState(runState({ relicId: "relic:laBanLech" }));
    expect(canRerollShop(cheap)).toEqual({ ok: true, cost: 20 });
    const pricey = runState({ relicId: "relic:hoLoGom" });
    expect(potionShopInfo(pricey, "lucDan").nextPrice).toBe(127);
    const potion = buyPotion(pricey, "lucDan").state;
    expect(potion.gold).toBe(pricey.gold - 127);
    expect(potion.goldSpent).toBe(127);
    for (const offer of offersOf(createShopState(pricey))) {
      const base =
        offer.kind === "gear"
          ? GEAR_PRICES[offer.gear.rarity]
          : GEM_TIER_SPECS[Number(offer.gemId.split("-")[1]) as 1 | 2 | 3].cost;
      expect(offer.price).toBe(Math.round(base * 1.06));
    }
  });
});

describe("buying offers", () => {
  test("adds gear and gems and marks them sold", () => {
    const state = deepFreeze(stockedShop());
    const gear = buyShopOffer(state, 0);
    const gem = buyShopOffer(gear.state, 1);
    expect(gear.ok && gem.ok).toBe(true);
    expect(gem.state.gear).toEqual([gearItem(7)]);
    expect(gem.state.gems).toEqual(["kim-1"]);
    expect(gem.state.gold).toBe(10000 - 630);
    expect(gem.state.goldSpent).toBe(630);
    expect(gem.state.shop!.offers.map((offer) => offer.sold)).toEqual([
      true,
      true,
      false,
      false,
    ]);
    expect(changedStreams(state, gem.state)).toEqual([]);
  });

  test.each([
    ["invalidTarget", stockedShop(), 9],
    ["alreadySold", buyShopOffer(stockedShop(), 0).state, 0],
    ["zoneLocked", stockedShop(), 2],
    ["zoneLocked", stockedShop(), 3],
    ["notEnoughGold", stockedShop({ gold: 479 }), 0],
    [
      "legendaryAlreadyEquipped",
      stockedShop({
        wave: 12,
        gear: [
          gearItem(1, { defId: "gear:canLongVan", rarity: "legendary" }),
        ],
        equipped: { ...runState().equipped, weapon: 1 },
      }),
      2,
    ],
  ] as const)("refuses with %s", (reason, state, index) => {
    expect(canBuyShopOffer(state, index)).toMatchObject({ ok: false, reason });
    const result = buyShopOffer(deepFreeze(state), index);
    expect(result).toMatchObject({ ok: false, reason });
    expect(result.state).toBe(state);
  });
});

describe("selling gear", () => {
  test.each([
    ["common", 40],
    ["uncommon", 96],
    ["rare", 192],
    ["legendary", 340],
  ] as const satisfies readonly (readonly [GearRarity, number])[])(
    "refunds 40%% of a %s item",
    (rarity, refund) => {
      const item = gearItem(1, { rarity, sockets: ["kim-1"] });
      const state = runState({
        gear: [item],
        forgeCounters: { 1: { elementChanges: 1, reforges: 1 } },
      });
      expect(gearResaleValue(item)).toBe(refund);
      expect(gearResaleValue(rarity)).toBe(refund);
      expect(canSellGear(state, 1)).toEqual({
        ok: true,
        cost: 0,
        refund,
        lostGems: ["kim-1"],
      });
      const sold = sellGear(deepFreeze(state), 1);
      expect(sold.state.gold).toBe(state.gold + refund);
      expect(sold.state.goldEarned).toBe(state.goldEarned);
      expect(sold.state.gear).toEqual([]);
      expect(sold.state.gems).toEqual([]);
      expect(sold.state.forgeCounters).toEqual({});
    },
  );

  test("lists only the socketed gems that selling would destroy", () => {
    const state = runState({
      gear: [
        gearItem(1, { sockets: [null, "moc-2"] }),
        gearItem(2, { rarity: "common", sockets: [] }),
      ],
    });
    expect(canSellGear(state, 1)).toMatchObject({ lostGems: ["moc-2"] });
    expect(canSellGear(state, 2)).toMatchObject({ lostGems: [] });
  });

  test("refuses missing, equipped and pending reforge items", () => {
    const state = runState({
      gear: [gearItem(0), gearItem(1)],
      equipped: { ...runState().equipped, weapon: 0 },
      pendingReforge: {
        instanceId: 1,
        offeredStat: { stat: "armor", value: 3 },
      },
    });
    expect(canSellGear(state, 5)).toMatchObject({ reason: "invalidTarget" });
    expect(canSellGear(state, 0)).toMatchObject({ reason: "invalidTarget" });
    expect(sellGear(state, 1)).toMatchObject({
      ok: false,
      reason: "reforgePending",
    });
  });
});

describe("potions", () => {
  test("shows owned over zone cap with a rising price", () => {
    let state = runState({ wave: 3, rng: seedRngStreamStates(SEED) });
    expect(potionShopInfo(state, "lucDan")).toEqual({
      potionId: "lucDan",
      owned: 0,
      zoneCap: 2,
      hardCap: 3,
      nextPrice: 120,
      canBuy: true,
      reason: null,
    });
    expect(potionShopInfo(state, "tocDan").nextPrice).toBe(120);
    const first = buyPotion(deepFreeze(state), "lucDan");
    expect(first.state.gold).toBe(state.gold - 120);
    expect(potionShopInfo(first.state, "lucDan").nextPrice).toBe(162);
    state = buyPotion(first.state, "lucDan").state;
    expect(state.goldSpent).toBe(282);
    expect(potionShopInfo(state, "lucDan")).toMatchObject({
      owned: 2,
      canBuy: false,
      reason: "zoneLocked",
    });
    expect(changedStreams(runState(), state)).toEqual([]);
  });

  test("raises the cap by zone up to the hard cap", () => {
    expect(potionShopInfo(runState({ wave: 8 }), "lucDan").zoneCap).toBe(3);
    expect(potionShopInfo(runState({ wave: 16 }), "lucDan").zoneCap).toBe(3);
    const maxed = runState({
      wave: 30,
      potions: { ...runState().potions, lucDan: 3 },
    });
    expect(canBuyPotion(maxed, "lucDan")).toMatchObject({
      ok: false,
      reason: "capReached",
    });
    expect(potionShopInfo(maxed, "lucDan")).toMatchObject({
      owned: 3,
      nextPrice: null,
      canBuy: false,
    });
    expect(canBuyPotion(runState({ gold: 119 }), "lucDan")).toEqual({
      ok: false,
      reason: "notEnoughGold",
      cost: 120,
    });
  });
});
