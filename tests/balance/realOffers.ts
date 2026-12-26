import {
  ELEMENTS,
  GEAR_SLOTS,
  GEM_REMOVE_COST,
  POTIONS,
  zoneOfWave,
  type EnhanceLevel,
  type GearInstance,
  type GemId,
  type RunInventory,
  type ShopOffer,
} from "../../src/contracts/index.ts";
import type { ActionResult } from "../../src/rules/actions.ts";
import { quoteElementChange, quoteEnhance } from "../../src/rules/economy.ts";
import {
  equippedLegendaryEffects,
  findGear,
  forgeCountersOf,
  isEquipped,
  legendaryEffectOf,
} from "../../src/rules/gearInventory.ts";
import { gearResaleValue, potionShopInfo } from "../../src/rules/shop.ts";
import type { Run } from "../../src/sim/index.ts";
import type { ScoreInventory } from "./gearScore.ts";
import type { ShopperProfile } from "./shopperProfiles.ts";

const MIN_GAIN_PER_GOLD = 0.00005;

export interface Purchase {
  readonly cost: number;
  readonly netCost: number;
  readonly gain: number;
  apply(): void;
}

export interface ShoppingTrip {
  readonly run: Run;
  readonly score: ScoreInventory;
  readonly profile: ShopperProfile;
  budget(): number;
}

interface Socket {
  readonly gear: GearInstance;
  readonly index: number;
}

function expect(result: ActionResult): void {
  if (!result.ok) throw new Error(`Bot command refused: ${result.reason}`);
}

function toShop(run: Run): Run {
  if (run.phase === "forge") run.enterShop();
  return run;
}

function toForge(run: Run): Run {
  if (run.phase === "shop") run.enterForge();
  return run;
}

function equippedItem(
  inventory: RunInventory,
  slot: GearInstance["slot"],
): GearInstance | undefined {
  const id = inventory.equipped[slot];
  return id === null ? undefined : findGear(inventory, id);
}

function emptySocket(inventory: RunInventory): Socket | null {
  for (const slot of GEAR_SLOTS) {
    const gear = equippedItem(inventory, slot);
    const index = gear?.sockets.indexOf(null) ?? -1;
    if (gear && index >= 0) return { gear, index };
  }
  return null;
}

function withSocketed(
  inventory: RunInventory,
  { gear, index }: Socket,
  gemId: GemId,
): RunInventory {
  const sockets = gear.sockets.map((held, i) => (i === index ? gemId : held));
  return {
    ...inventory,
    gear: inventory.gear.map((item) =>
      item.instanceId === gear.instanceId ? { ...gear, sockets } : item,
    ),
  };
}

export function socketHeldGems(run: Run): void {
  for (;;) {
    const socket = emptySocket(run.inventory);
    const gemId = run.inventory.gems[0];
    if (socket === null || gemId === undefined) return;
    const { instanceId } = socket.gear;
    expect(toForge(run).socketGem(instanceId, socket.index, gemId));
  }
}

function salvageGems(trip: ShoppingTrip, item: GearInstance): void {
  item.sockets.forEach((gemId, index) => {
    if (gemId === null || emptySocket(trip.run.inventory) === null) return;
    if (trip.budget() < GEM_REMOVE_COST) return;
    expect(toForge(trip.run).removeGem(item.instanceId, index));
    socketHeldGems(trip.run);
  });
}

export function sellSpareGear(trip: ShoppingTrip): void {
  const { run } = trip;
  socketHeldGems(run);
  for (const item of run.inventory.gear) {
    if (isEquipped(run.inventory, item.instanceId)) continue;
    if (trip.profile.salvagesGems) salvageGems(trip, item);
    expect(run.sellGear(item.instanceId));
  }
}

function improvement(trip: ShoppingTrip, next: RunInventory): number {
  return trip.score(next) / trip.score(trip.run.inventory) - 1;
}

function gearPurchase(
  trip: ShoppingTrip,
  offer: Extract<ShopOffer, { kind: "gear" }>,
  offerIndex: number,
): Purchase {
  const { run } = trip;
  const { inventory } = run;
  const { gear, price } = offer;
  const replaced = equippedItem(inventory, gear.slot);
  const refund = replaced ? gearResaleValue(replaced) : 0;
  return {
    cost: price,
    netCost: price - refund,
    gain: improvement(trip, {
      ...inventory,
      gear: [...inventory.gear, gear],
      equipped: { ...inventory.equipped, [gear.slot]: gear.instanceId },
    }),
    apply() {
      expect(toShop(run).buyShopOffer(offerIndex));
      expect(run.equipGear(gear.instanceId));
      sellSpareGear(trip);
    },
  };
}

function gemPurchase(
  trip: ShoppingTrip,
  offer: Extract<ShopOffer, { kind: "gem" }>,
  offerIndex: number,
): Purchase | null {
  const { run } = trip;
  const socket = emptySocket(run.inventory);
  if (socket === null) return null;
  return {
    cost: offer.price,
    netCost: offer.price,
    gain: improvement(
      trip,
      withSocketed(run.inventory, socket, offer.gemId),
    ),
    apply() {
      expect(toShop(run).buyShopOffer(offerIndex));
      socketHeldGems(run);
    },
  };
}

function isDuplicateLegendary(run: Run, gear: GearInstance): boolean {
  const effect = legendaryEffectOf(gear.defId);
  return effect !== null && equippedLegendaryEffects(run.inventory).has(effect);
}

function offerPurchases(trip: ShoppingTrip): Purchase[] {
  return (trip.run.shop?.offers ?? []).flatMap((offer, index) => {
    if (offer.sold) return [];
    if (offer.kind === "gear") {
      if (isDuplicateLegendary(trip.run, offer.gear)) return [];
      return gearPurchase(trip, offer, index);
    }
    return gemPurchase(trip, offer, index) ?? [];
  });
}

function enhancePurchases(trip: ShoppingTrip): Purchase[] {
  const { run } = trip;
  const { inventory } = run;
  return GEAR_SLOTS.flatMap((slot) => {
    const level = inventory.slotEnhance[slot];
    const quote = quoteEnhance(level, zoneOfWave(run.wave), Infinity);
    if (!quote.ok || inventory.equipped[slot] === null) return [];
    const slotEnhance = {
      ...inventory.slotEnhance,
      [slot]: (level + 1) as EnhanceLevel,
    };
    return {
      cost: quote.cost,
      netCost: quote.cost,
      gain: improvement(trip, { ...inventory, slotEnhance }),
      apply: () => expect(toForge(run).enhanceSlot(slot)),
    };
  });
}

function potionPurchases(trip: ShoppingTrip): Purchase[] {
  const { run } = trip;
  const { inventory } = run;
  const state = run.state();
  return POTIONS.flatMap((potion) => {
    const { owned, zoneCap, nextPrice } = potionShopInfo(state, potion);
    if (owned >= zoneCap || nextPrice === null) return [];
    const potions = { ...inventory.potions, [potion]: owned + 1 };
    return {
      cost: nextPrice,
      netCost: nextPrice,
      gain: improvement(trip, { ...inventory, potions }),
      apply: () => expect(toShop(run).buyPotion(potion)),
    };
  });
}

function elementPurchases(trip: ShoppingTrip): Purchase[] {
  const { run, profile } = trip;
  if (!profile.swapsElements) return [];
  const { inventory } = run;
  const state = run.state();
  return GEAR_SLOTS.flatMap((slot) => {
    const gear = equippedItem(inventory, slot);
    if (!gear) return [];
    const { instanceId } = gear;
    const { elementChanges } = forgeCountersOf(state, instanceId);
    return ELEMENTS.flatMap((element) => {
      const quote = quoteElementChange(gear, element, elementChanges, Infinity);
      if (!quote.ok) return [];
      const swapped = inventory.gear.map((item) =>
        item.instanceId === instanceId ? { ...item, element } : item,
      );
      return {
        cost: quote.cost,
        netCost: quote.cost,
        gain: improvement(trip, { ...inventory, gear: swapped }),
        apply: () => expect(toForge(run).changeElement(instanceId, element)),
      };
    });
  });
}

export function valuePerGold({ gain, netCost }: Purchase): number {
  return gain / Math.max(1, netCost);
}

export function worthwhilePurchases(trip: ShoppingTrip): Purchase[] {
  return [
    ...offerPurchases(trip),
    ...enhancePurchases(trip),
    ...potionPurchases(trip),
    ...elementPurchases(trip),
  ]
    .filter(
      (purchase) =>
        purchase.cost <= trip.budget() &&
        valuePerGold(purchase) >= MIN_GAIN_PER_GOLD,
    )
    .sort((a, b) => valuePerGold(b) - valuePerGold(a));
}
