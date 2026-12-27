import {
  ELEMENTS,
  GEAR_SLOTS,
  GEM_REMOVE_COST,
  POTIONS,
  REFORGE_ROLL_FLOOR_PCT,
  zoneOfWave,
  type EnhanceLevel,
  type GearInstance,
  type GemId,
  type GoldSink,
  type RunInventory,
  type ShopOffer,
} from "../../src/contracts/index.ts";
import { REFORGE_POOL_SPECS } from "../../src/data/gear/index.ts";
import type { ActionResult } from "../../src/rules/actions.ts";
import {
  quoteElementChange,
  quoteEnhance,
  quoteReforge,
} from "../../src/rules/economy.ts";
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
  readonly sink: GoldSink;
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
    sink: "gear",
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
    sink: "gem",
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
      sink: "enhance",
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
      sink: "potion",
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
        sink: "reforge",
        cost: quote.cost,
        netCost: quote.cost,
        gain: improvement(trip, { ...inventory, gear: swapped }),
        apply: () => expect(toForge(run).changeElement(instanceId, element)),
      };
    });
  });
}

function withGear(inventory: RunInventory, next: GearInstance): RunInventory {
  return {
    ...inventory,
    gear: inventory.gear.map((item) =>
      item.instanceId === next.instanceId ? next : item,
    ),
  };
}

function expectedReforgeGain(trip: ShoppingTrip, gear: GearInstance): number {
  const lines = REFORGE_POOL_SPECS.find(
    (pool) => pool.slot === gear.slot,
  )!.lines.filter(({ stat }) => stat !== gear.reforgedStat?.stat);
  const meanRoll = (100 + REFORGE_ROLL_FLOOR_PCT) / 200;
  const gains = lines.map(({ stat, min, max }) => {
    const reforgedStat = { stat, value: min + (max - min) * meanRoll };
    const next = withGear(trip.run.inventory, { ...gear, reforgedStat });
    return Math.max(0, improvement(trip, next));
  });
  return gains.reduce((total, gain) => total + gain, 0) / gains.length;
}

function reforgeAndKeepBetter(trip: ShoppingTrip, id: number): void {
  const forge = toForge(trip.run);
  expect(forge.reforgeGear(id));
  const { offeredStat } = forge.state().pendingReforge!;
  const gear = findGear(forge.inventory, id)!;
  const offered = { ...gear, reforgedStat: offeredStat };
  const better = improvement(trip, withGear(forge.inventory, offered)) > 0;
  expect(forge.resolveReforge(better ? "offered" : "current"));
}

function reforgePurchases(trip: ShoppingTrip): Purchase[] {
  const { run } = trip;
  const state = run.state();
  return GEAR_SLOTS.flatMap((slot) => {
    const gear = equippedItem(run.inventory, slot);
    if (!gear) return [];
    const { instanceId } = gear;
    const { reforges } = forgeCountersOf(state, instanceId);
    const quote = quoteReforge(gear, reforges, false, Infinity);
    if (!quote.ok) return [];
    return {
      sink: "reforge",
      cost: quote.cost,
      netCost: quote.cost,
      gain: expectedReforgeGain(trip, gear),
      apply: () => reforgeAndKeepBetter(trip, instanceId),
    };
  });
}

export function valuePerGold({ gain, netCost }: Purchase): number {
  return gain / Math.max(1, netCost);
}

export function worthwhilePurchases(trip: ShoppingTrip): Purchase[] {
  const minGain = trip.profile.sinkPlan === null ? MIN_GAIN_PER_GOLD : 0;
  return [
    ...offerPurchases(trip),
    ...enhancePurchases(trip),
    ...potionPurchases(trip),
    ...elementPurchases(trip),
    ...reforgePurchases(trip),
  ]
    .filter(
      (purchase) =>
        purchase.cost <= trip.budget() && valuePerGold(purchase) > minGain,
    )
    .sort((a, b) => valuePerGold(b) - valuePerGold(a));
}
