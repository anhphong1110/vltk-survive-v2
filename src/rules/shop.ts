import {
  GEM_TIER_SPECS,
  potionPurchaseCap,
  STAT_SHOP_CAPS,
  zoneOfWave,
  type CommandRejection,
  type GearInstance,
  type GearInstanceId,
  type GearRarity,
  type GemId,
  type GemTier,
  type PotionId,
  type RelicId,
  type RunState,
  type ShopOffer,
  type ShopState,
} from "../contracts/index.ts";
import {
  charge,
  INTERMISSION_PHASES,
  perform,
  phaseRefusal,
  refuse,
  SHOP_PHASES,
  spendGold,
  type ActionCheck,
  type ActionResult,
  type Applied,
} from "./actions.ts";
import {
  gearSellValue,
  potionCost,
  quotePotion,
  rerollCost,
} from "./economy.ts";
import {
  equippedLegendaryEffects,
  findGear,
  isEquipped,
  legendaryEffectOf,
} from "./gearInventory.ts";
import { relicPrice } from "./shopPricing.ts";
import { createShopState, legendaryShopLock } from "./shopStock.ts";

export * from "./shopStock.ts";

export function nextRerollPrice(
  shop: ShopState,
  relicId: RelicId | null,
): number {
  return relicPrice(rerollCost(shop.rerollCount), relicId, "rerollCostPct");
}

export function canRerollShop(state: RunState): ActionCheck {
  const blocked = phaseRefusal(state, SHOP_PHASES);
  if (blocked) return blocked;
  if (state.shop === null) return refuse("invalidTarget");
  return charge(nextRerollPrice(state.shop, state.relicId), state.gold);
}

export function rerollShop(state: RunState): ActionResult {
  return perform(state, "rerollShop", canRerollShop(state), ({ cost }) => {
    const paid = spendGold(state, cost, "rerollShop", "reforge");
    const rerollCount = state.shop!.rerollCount + 1;
    return { ...paid, state: createShopState(paid.state, rerollCount) };
  });
}

function offerLock(
  state: RunState,
  offer: ShopOffer,
): CommandRejection | null {
  if (offer.kind === "gem") {
    const tier = Number(offer.gemId.split("-")[1]) as GemTier;
    return zoneOfWave(state.wave) < GEM_TIER_SPECS[tier].minZone
      ? "zoneLocked"
      : null;
  }
  if (offer.gear.rarity !== "legendary") return null;
  const lock = legendaryShopLock(state.wave);
  if (lock.locked) return lock.reason;
  const effect = legendaryEffectOf(offer.gear.defId);
  return effect !== null && equippedLegendaryEffects(state).has(effect)
    ? "legendaryAlreadyEquipped"
    : null;
}

export function canBuyShopOffer(
  state: RunState,
  offerIndex: number,
): ActionCheck<{ offer: ShopOffer }> {
  const blocked = phaseRefusal(state, SHOP_PHASES);
  if (blocked) return blocked;
  const offer = state.shop?.offers[offerIndex];
  if (offer === undefined) return refuse("invalidTarget");
  if (offer.sold) return refuse("alreadySold", offer.price);
  const lock = offerLock(state, offer);
  if (lock !== null) return refuse(lock, offer.price);
  const quote = charge(offer.price, state.gold);
  return quote.ok ? { ...quote, offer } : quote;
}

function takeOffer(state: RunState, offer: ShopOffer): Applied {
  if (offer.kind === "gear") {
    return {
      state: { ...state, gear: [...state.gear, offer.gear] },
      events: [{ type: "gearAcquired", gear: offer.gear }],
    };
  }
  const gemId: GemId = offer.gemId;
  return {
    state: { ...state, gems: [...state.gems, gemId] },
    events: [{ type: "gemAcquired", gemId }],
  };
}

export function buyShopOffer(
  state: RunState,
  offerIndex: number,
): ActionResult {
  const check = canBuyShopOffer(state, offerIndex);
  return perform(state, "buyOffer", check, ({ cost, offer }) => {
    const reason = offer.kind === "gear" ? "buyGear" : "buyGem";
    const sink = offer.kind === "gear" ? "gear" : "gem";
    const paid = spendGold(state, cost, reason, sink);
    const taken = takeOffer(paid.state, offer);
    const shop = state.shop!;
    const offers = shop.offers.map((entry, index) =>
      index === offerIndex ? { ...entry, sold: true } : entry,
    );
    return {
      state: { ...taken.state, shop: { ...shop, offers } },
      events: [...paid.events, ...taken.events],
    };
  });
}

export function gearResaleValue(gear: GearInstance | GearRarity): number {
  return gearSellValue(typeof gear === "string" ? gear : gear.rarity);
}

export function canSellGear(
  state: RunState,
  instanceId: GearInstanceId,
): ActionCheck<{ refund: number; lostGems: readonly GemId[] }> {
  const blocked = phaseRefusal(state, INTERMISSION_PHASES);
  if (blocked) return blocked;
  const gear = findGear(state, instanceId);
  if (gear === undefined || isEquipped(state, instanceId)) {
    return refuse("invalidTarget");
  }
  if (state.pendingReforge?.instanceId === instanceId) {
    return refuse("reforgePending");
  }
  const lostGems = gear.sockets.filter((socketed) => socketed !== null);
  return { ok: true, cost: 0, refund: gearResaleValue(gear), lostGems };
}

export function sellGear(
  state: RunState,
  instanceId: GearInstanceId,
): ActionResult {
  const check = canSellGear(state, instanceId);
  return perform(state, "sellGear", check, ({ refund }) => {
    const forgeCounters = { ...state.forgeCounters };
    delete forgeCounters[instanceId];
    return {
      state: {
        ...state,
        gold: state.gold + refund,
        gear: state.gear.filter((item) => item.instanceId !== instanceId),
        forgeCounters,
      },
      events: [
        { type: "gearSold", instanceId },
        { type: "goldChanged", delta: refund, reason: "sell" },
      ],
    };
  });
}

function potionPrice(state: RunState, potionId: PotionId): number {
  const paid = state.potions[potionId] - state.freeUpgrades.potions[potionId];
  const base = potionCost(potionId, paid);
  return relicPrice(base, state.relicId, "shopPricePct");
}

export function canBuyPotion(
  state: RunState,
  potionId: PotionId,
): ActionCheck {
  const blocked = phaseRefusal(state, SHOP_PHASES);
  if (blocked) return blocked;
  const price = potionPrice(state, potionId);
  const limit = quotePotion(
    potionId,
    state.potions[potionId],
    zoneOfWave(state.wave),
    Number.POSITIVE_INFINITY,
  );
  return limit.ok ? charge(price, state.gold) : refuse(limit.reason, price);
}

export interface PotionShopInfo {
  readonly potionId: PotionId;
  readonly owned: number;
  readonly zoneCap: number;
  readonly hardCap: number;
  readonly nextPrice: number | null;
  readonly canBuy: boolean;
  readonly reason: CommandRejection | null;
}

export function potionShopInfo(
  state: RunState,
  potionId: PotionId,
): PotionShopInfo {
  const check = canBuyPotion(state, potionId);
  const owned = state.potions[potionId];
  const hardCap = STAT_SHOP_CAPS[potionId];
  return {
    potionId,
    owned,
    zoneCap: potionPurchaseCap(potionId, zoneOfWave(state.wave)),
    hardCap,
    nextPrice: owned < hardCap ? potionPrice(state, potionId) : null,
    canBuy: check.ok,
    reason: check.ok ? null : check.reason,
  };
}

export function buyPotion(state: RunState, potionId: PotionId): ActionResult {
  const check = canBuyPotion(state, potionId);
  return perform(state, "buyPotion", check, ({ cost }) => {
    const paid = spendGold(state, cost, "potion", "potion");
    const count = state.potions[potionId] + 1;
    return {
      state: {
        ...paid.state,
        potions: { ...state.potions, [potionId]: count },
      },
      events: [...paid.events, { type: "potionBought", potionId, count }],
    };
  });
}
