import type { EnhanceLevel, GearRarity, GearSlot, GemTier } from "./gear.ts";
import type { StatLine } from "./stats.ts";
import type { ZoneId } from "./waves.ts";

export const GEAR_PRICES: Readonly<Record<GearRarity, number>> = {
  common: 100,
  uncommon: 240,
  rare: 480,
  legendary: 850,
};
export const GEAR_SELL_RATE = 0.4;
export const SHOP_REROLL_BASE_COST = 40;
export const SHOP_REROLL_COST_STEP = 20;

export interface EnhanceStep {
  readonly level: Exclude<EnhanceLevel, 0>;
  readonly cost: number;
  readonly bonusPct: number;
  readonly minZone: ZoneId;
}

export const ENHANCE_STEPS: readonly EnhanceStep[] = [
  { level: 1, cost: 60, bonusPct: 0.1, minZone: 1 },
  { level: 2, cost: 110, bonusPct: 0.08, minZone: 1 },
  { level: 3, cost: 180, bonusPct: 0.07, minZone: 1 },
  { level: 4, cost: 260, bonusPct: 0.06, minZone: 1 },
  { level: 5, cost: 360, bonusPct: 0.05, minZone: 1 },
  { level: 6, cost: 480, bonusPct: 0.05, minZone: 3 },
  { level: 7, cost: 620, bonusPct: 0.05, minZone: 3 },
  { level: 8, cost: 780, bonusPct: 0.06, minZone: 3 },
];

export const MAX_ENHANCE_RESONANCE = {
  weapon: { mainTagDamagePct: 0.15 },
  robe: { maxHpPct: 0.15, shieldPct: 0.15 },
  hat: { critChance: 0.06, critDamagePct: 0.15 },
  boots: { dashCooldownPct: -0.15, attackSpeedPct: 0.1 },
  charm: { buffCooldownPct: -0.12, radiusPct: 0.1 },
} as const satisfies Readonly<Record<GearSlot, object>>;

export interface GemTierSpec {
  readonly cost: number;
  readonly minZone: ZoneId;
}

export const GEM_TIER_SPECS: Readonly<Record<GemTier, GemTierSpec>> = {
  1: { cost: 150, minZone: 1 },
  2: { cost: 320, minZone: 2 },
  3: { cost: 550, minZone: 3 },
};
export const GEM_REMOVE_COST = 60;

export const ELEMENT_CHANGE_COSTS = [90, 150, 220] as const;
export const REFORGE_BASE_COST = 70;
export const REFORGE_COST_STEP = 30;
export const REFORGE_ROLL_FLOOR_PCT = 30;
export const MAX_ELEMENT_CHANGES_PER_ITEM = 3;
export const MAX_REFORGES_PER_ITEM = 5;

export const POTIONS = [
  "lucDan",
  "tocDan",
  "tamDan",
  "huyetDan",
  "thietDan",
] as const;
export type PotionId = (typeof POTIONS)[number];
export type PotionCounts = Readonly<Record<PotionId, number>>;

export interface PotionSpec {
  readonly bonus: StatLine;
  readonly baseCost: number;
}

export const POTION_SPECS: Readonly<Record<PotionId, PotionSpec>> = {
  lucDan: { bonus: { stat: "damagePct", value: 0.05 }, baseCost: 120 },
  tocDan: { bonus: { stat: "attackSpeedPct", value: 0.05 }, baseCost: 120 },
  tamDan: { bonus: { stat: "critChance", value: 0.03 }, baseCost: 110 },
  huyetDan: { bonus: { stat: "maxHp", value: 30 }, baseCost: 90 },
  thietDan: { bonus: { stat: "armor", value: 2 }, baseCost: 90 },
};
export const POTION_COST_GROWTH = 1.35;

export type StatShopCaps = PotionCounts;
export type PotionZoneCaps = Readonly<Record<ZoneId, number>>;

export const STAT_SHOP_CAPS: StatShopCaps = {
  lucDan: 3,
  tocDan: 3,
  tamDan: 2,
  huyetDan: 2,
  thietDan: 2,
};

export const POTION_ZONE_CAPS: PotionZoneCaps = {
  1: 2,
  2: 3,
  3: Number.POSITIVE_INFINITY,
  4: Number.POSITIVE_INFINITY,
};

export function potionPurchaseCap(potion: PotionId, zone: ZoneId): number {
  return Math.min(STAT_SHOP_CAPS[potion], POTION_ZONE_CAPS[zone]);
}
