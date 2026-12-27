import {
  GEAR_PRICES,
  type GoldSink,
  type PowerProfile,
} from "../../src/contracts/index.ts";

const CASUAL_PERCEPTION_NOISE = 0.16;
const TYPICAL_PERCEPTION_NOISE = 0.15;
const TYPICAL_REROLL_BUDGET = 350;

export type SynergyAwareness = "none" | "basic" | "full";

export type SinkPlan = Readonly<Record<GoldSink, number>>;

const TYPICAL_SINK_PLAN: SinkPlan = {
  gear: 0.41,
  enhance: 0.27,
  gem: 0.12,
  potion: 0.15,
  reforge: 0.05,
  event: 0,
};

export interface ShopperProfile {
  readonly sinkPlan: SinkPlan | null;
  readonly spendCap: number;
  readonly perceptionNoise: number;
  readonly synergy: SynergyAwareness;
  readonly salvagesGems: boolean;
  readonly swapsElements: boolean;
  readonly maxRerolls: number;
  wantsReroll(budget: number, price: number): boolean;
}

export const SHOPPER_PROFILES: Readonly<Record<PowerProfile, ShopperProfile>> =
  {
    p25: {
      sinkPlan: null,
      spendCap: 0.84,
      perceptionNoise: CASUAL_PERCEPTION_NOISE,
      synergy: "none",
      salvagesGems: false,
      swapsElements: false,
      maxRerolls: 0,
      wantsReroll: () => false,
    },
    p50: {
      sinkPlan: TYPICAL_SINK_PLAN,
      spendCap: 1,
      perceptionNoise: TYPICAL_PERCEPTION_NOISE,
      synergy: "basic",
      salvagesGems: true,
      swapsElements: false,
      maxRerolls: 1,
      wantsReroll: (budget) => budget >= TYPICAL_REROLL_BUDGET,
    },
    p90: {
      sinkPlan: null,
      spendCap: 1,
      perceptionNoise: 0,
      synergy: "full",
      salvagesGems: true,
      swapsElements: true,
      maxRerolls: Infinity,
      wantsReroll: (budget, price) => budget - price >= GEAR_PRICES.uncommon,
    },
  };
