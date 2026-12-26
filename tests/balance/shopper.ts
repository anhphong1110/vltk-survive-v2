import {
  GEAR_RARITIES,
  GEM_TIERS,
  POTIONS,
  zoneOfWave,
  type EnhanceLevel,
  type PotionId,
  type PowerProfile,
  type ZoneId,
} from "../../src/contracts/index.ts";
import {
  gearUpgradeNetCost,
  quoteEnhance,
  quoteGear,
  quoteGem,
  quotePotion,
  type Quote,
} from "../../src/rules/economy.ts";

const MAX_GEMS = 6;

interface Inventory {
  enhance: EnhanceLevel;
  gearTier: number;
  gems: number;
  potions: Record<PotionId, number>;
}

interface Visit {
  readonly wave: number;
  readonly zone: ZoneId;
}

type Offer = (inventory: Inventory, visit: Visit, gold: number) => number | null;

function accept(quote: Quote, apply: () => void): number | null {
  if (!quote.ok) return null;
  apply();
  return quote.cost;
}

const enhanceOffer: Offer = (inventory, { zone }, gold) =>
  accept(quoteEnhance(inventory.enhance, zone, gold), () => {
    inventory.enhance = (inventory.enhance + 1) as EnhanceLevel;
  });

const gearOffer: Offer = (inventory, { wave }, gold) => {
  const rarity = GEAR_RARITIES[inventory.gearTier];
  if (rarity === undefined) return null;
  const owned = GEAR_RARITIES[inventory.gearTier - 1] ?? null;
  const cost = gearUpgradeNetCost(owned, rarity);
  if (!quoteGear(rarity, wave, Infinity).ok || cost > gold) return null;
  inventory.gearTier += 1;
  return cost;
};

const gemOffer: Offer = (inventory, { zone }, gold) => {
  if (inventory.gems >= MAX_GEMS) return null;
  const tier = GEM_TIERS[Math.min(zone, GEM_TIERS.length) - 1]!;
  return accept(quoteGem(tier, zone, gold), () => {
    inventory.gems += 1;
  });
};

function potionOffer(potion: PotionId): Offer {
  return (inventory, { zone }, gold) =>
    accept(quotePotion(potion, inventory.potions[potion], zone, gold), () => {
      inventory.potions[potion] += 1;
    });
}

const OFFERS: readonly Offer[] = [
  enhanceOffer,
  potionOffer("lucDan"),
  gearOffer,
  gemOffer,
  ...POTIONS.filter((potion) => potion !== "lucDan").map(potionOffer),
];

export interface Shopper {
  visit(wave: number, gold: number): number;
}

export function createShopper(profile: PowerProfile): Shopper {
  const spreadsPurchases = profile === "p25";
  const inventory: Inventory = {
    enhance: 0,
    gearTier: 0,
    gems: 0,
    potions: { lucDan: 0, tocDan: 0, tamDan: 0, huyetDan: 0, thietDan: 0 },
  };
  let cursor = 0;

  const buyOne = (visit: Visit, gold: number): number | null => {
    const start = spreadsPurchases ? cursor : 0;
    for (let step = 0; step < OFFERS.length; step += 1) {
      const index = (start + step) % OFFERS.length;
      const cost = OFFERS[index]!(inventory, visit, gold);
      if (cost === null) continue;
      cursor = index + 1;
      return cost;
    }
    return null;
  };

  return {
    visit(wave, gold) {
      const visit = { wave, zone: zoneOfWave(wave) };
      let spent = 0;
      let cost = buyOne(visit, gold);
      while (cost !== null) {
        spent += cost;
        cost = buyOne(visit, gold - spent);
      }
      return spent;
    },
  };
}
