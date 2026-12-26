import { GEAR_PRICES, type PowerProfile } from "../../src/contracts/index.ts";

const CASUAL_SHORTLIST = 4;
const TYPICAL_PERCEPTION_NOISE = 0.15;
const TYPICAL_REROLL_BUDGET = 350;

export type SynergyAwareness = "none" | "basic" | "full";

export interface ShopperProfile {
  readonly spendCap: number;
  readonly perceptionNoise: number;
  readonly shortlist: number;
  readonly synergy: SynergyAwareness;
  readonly salvagesGems: boolean;
  readonly swapsElements: boolean;
  readonly maxRerolls: number;
  wantsReroll(budget: number, price: number): boolean;
}

export const SHOPPER_PROFILES: Readonly<Record<PowerProfile, ShopperProfile>> =
  {
    p25: {
      spendCap: 0.75,
      perceptionNoise: 0,
      shortlist: CASUAL_SHORTLIST,
      synergy: "none",
      salvagesGems: false,
      swapsElements: false,
      maxRerolls: 0,
      wantsReroll: () => false,
    },
    p50: {
      spendCap: 0.85,
      perceptionNoise: TYPICAL_PERCEPTION_NOISE,
      shortlist: 1,
      synergy: "basic",
      salvagesGems: true,
      swapsElements: false,
      maxRerolls: 1,
      wantsReroll: (budget) => budget >= TYPICAL_REROLL_BUDGET,
    },
    p90: {
      spendCap: 1,
      perceptionNoise: 0,
      shortlist: 1,
      synergy: "full",
      salvagesGems: true,
      swapsElements: true,
      maxRerolls: Infinity,
      wantsReroll: (budget, price) => budget - price >= GEAR_PRICES.uncommon,
    },
  };
