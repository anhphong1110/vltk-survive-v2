import {
  createRng,
  seedRngState,
  type PowerProfile,
  type Rng,
} from "../../src/contracts/index.ts";
import { nextRerollPrice } from "../../src/rules/shop.ts";
import type { Run, SimContent } from "../../src/sim/index.ts";
import { createInventoryScore } from "./gearScore.ts";
import {
  sellSpareGear,
  valuePerGold,
  worthwhilePurchases,
  type Purchase,
  type ShoppingTrip,
} from "./realOffers.ts";
import { SHOPPER_PROFILES, type ShopperProfile } from "./shopperProfiles.ts";

export interface RealShopper {
  visit(run: Run, wallet: number): number;
}

type Picker = (ranked: readonly Purchase[]) => Purchase | undefined;

function createPicker(
  { perceptionNoise, shortlist }: ShopperProfile,
  rng: Rng,
): Picker {
  const perceived = (purchase: Purchase): number =>
    valuePerGold(purchase) *
    (1 + perceptionNoise * (2 * rng.nextFloat() - 1));
  return (ranked) => {
    if (ranked.length === 0) return undefined;
    if (shortlist > 1) {
      return ranked[rng.nextInt(0, Math.min(shortlist, ranked.length))];
    }
    if (perceptionNoise === 0) return ranked[0];
    return ranked
      .map((purchase) => ({ purchase, value: perceived(purchase) }))
      .reduce((best, next) => (next.value > best.value ? next : best))
      .purchase;
  };
}

function buyWhileWorthwhile(trip: ShoppingTrip, pick: Picker): void {
  let purchase = pick(worthwhilePurchases(trip));
  while (purchase) {
    purchase.apply();
    purchase = pick(worthwhilePurchases(trip));
  }
}

function reroll(trip: ShoppingTrip): boolean {
  const { run, profile } = trip;
  if (run.phase === "forge") run.enterShop();
  if (run.shop === null) return false;
  const price = nextRerollPrice(run.shop, null);
  if (!profile.wantsReroll(trip.budget(), price)) return false;
  return run.rerollShop().ok;
}

export function createRealShopper(
  content: SimContent,
  power: PowerProfile,
  seed = 1,
): RealShopper {
  const profile = SHOPPER_PROFILES[power];
  const pick = createPicker(profile, createRng(seedRngState(seed, "shop")));
  let spent = 0;
  return {
    visit(run, wallet) {
      const startGold = run.gold;
      const allowance =
        Math.floor(profile.spendCap * (wallet + spent)) - spent;
      const trip: ShoppingTrip = {
        run,
        profile,
        score: createInventoryScore(content, run, power),
        budget: () => allowance - (startGold - run.gold),
      };
      sellSpareGear(trip);
      buyWhileWorthwhile(trip, pick);
      for (let used = 0; used < profile.maxRerolls && reroll(trip); used += 1) {
        buyWhileWorthwhile(trip, pick);
      }
      const cost = startGold - run.gold;
      spent += cost;
      return cost;
    },
  };
}
