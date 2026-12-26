import { GEAR_PRICES, type PowerProfile } from "../../src/contracts/index.ts";
import { nextRerollPrice } from "../../src/rules/shop.ts";
import type { Run, SimContent } from "../../src/sim/index.ts";
import { createInventoryScore } from "./gearScore.ts";
import {
  sellSpareGear,
  worthwhilePurchases,
  type Purchase,
  type PurchaseKind,
  type ShoppingTrip,
} from "./realOffers.ts";

const KIND_ROTATION: readonly PurchaseKind[] = [
  "gear",
  "enhance",
  "potion",
  "gem",
];
const EXCESS_GOLD_AFTER_REROLL = GEAR_PRICES.uncommon;

export interface RealShopper {
  visit(run: Run, gold: number): number;
}

type Picker = (ranked: readonly Purchase[]) => Purchase | undefined;

const pickBestValue: Picker = (ranked) => ranked[0];

function createSpreadingPicker(): Picker {
  let cursor = 0;
  return (ranked) => {
    for (let step = 0; step < KIND_ROTATION.length; step += 1) {
      const index = (cursor + step) % KIND_ROTATION.length;
      const found = ranked.find(
        (purchase) => purchase.kind === KIND_ROTATION[index],
      );
      if (!found) continue;
      cursor = index + 1;
      return found;
    }
    return undefined;
  };
}

function buyWhileWorthwhile(trip: ShoppingTrip, pick: Picker): void {
  let purchase = pick(worthwhilePurchases(trip));
  while (purchase) {
    purchase.apply();
    purchase = pick(worthwhilePurchases(trip));
  }
}

function rerollWithExcessGold(trip: ShoppingTrip): boolean {
  const { run } = trip;
  if (run.phase === "forge") run.enterShop();
  if (run.shop === null) return false;
  const cost = nextRerollPrice(run.shop, null);
  if (trip.budget() - cost < EXCESS_GOLD_AFTER_REROLL) return false;
  return run.rerollShop().ok;
}

export function createRealShopper(
  content: SimContent,
  profile: PowerProfile,
): RealShopper {
  const spreadsPurchases = profile === "p25";
  const pick = spreadsPurchases ? createSpreadingPicker() : pickBestValue;
  return {
    visit(run, gold) {
      const startGold = run.gold;
      const trip: ShoppingTrip = {
        run,
        score: createInventoryScore(content, run),
        budget: () => gold - (startGold - run.gold),
      };
      sellSpareGear(trip);
      buyWhileWorthwhile(trip, pick);
      if (!spreadsPurchases && rerollWithExcessGold(trip)) {
        buyWhileWorthwhile(trip, pick);
      }
      return startGold - run.gold;
    },
  };
}
