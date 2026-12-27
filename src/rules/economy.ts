import {
  assertWave,
  BOT_PROFILE_SPECS,
  ELEMENT_CHANGE_COSTS,
  ENHANCE_STEPS,
  GEAR_PRICES,
  GEAR_SELL_RATE,
  GEAR_SLOTS,
  GEM_REMOVE_COST,
  GEM_TIER_SPECS,
  GEM_TIERS,
  GEAR_RARITIES,
  goldBudget,
  LEGENDARY_MIN_WAVE,
  MAX_ELEMENT_CHANGES_PER_ITEM,
  MAX_ENHANCE_LEVEL,
  MAX_ENHANCE_RESONANCE,
  MAX_REFORGES_PER_ITEM,
  POTION_COST_GROWTH,
  POTION_SPECS,
  potionPurchaseCap,
  POTIONS,
  RARE_SOCKETS_BY_ZONE,
  RARITY_SPECS,
  REFORGE_BASE_COST,
  REFORGE_COST_STEP,
  SHIELD_BREAK_STUN_CAP_SECONDS,
  SHOP_REROLL_BASE_COST,
  SHOP_REROLL_COST_STEP,
  STAT_SHOP_CAPS,
  TOTAL_WAVES,
  xpToNext,
  type CommandRejection,
  type ElementId,
  type EnhanceLevel,
  type EnhanceStep,
  type ForgeCounters,
  type GearInstance,
  type GearRarity,
  type GearSlot,
  type GemTier,
  type PotionCounts,
  type PotionId,
  type SkillTag,
  type SlotEnhance,
  type StatLine,
  type TagBonus,
  type ZoneId,
} from "../contracts/index.ts";

export type Quote =
  | { readonly ok: true; readonly cost: number }
  | { readonly ok: false; readonly reason: CommandRejection };

function reject(reason: CommandRejection): Quote {
  return { ok: false, reason };
}

function charge(cost: number, gold: number): Quote {
  return gold >= cost ? { ok: true, cost } : reject("notEnoughGold");
}

function sumOfFirst(count: number, valueAt: (index: number) => number): number {
  let total = 0;
  for (let index = 0; index < count; index += 1) total += valueAt(index);
  return total;
}

export const LAST_SHOP_WAVE = TOTAL_WAVES - 1;
export const PROGRESSION_FLOOR_RATE = 0.6;

export function cumulativeGoldBudget(lastWave: number = TOTAL_WAVES): number {
  assertWave(lastWave);
  return sumOfFirst(lastWave, (index) => goldBudget(index + 1));
}

export function usableGold(
  pickupRate: number = BOT_PROFILE_SPECS.p50.pickupRate,
): number {
  return Math.round(cumulativeGoldBudget(LAST_SHOP_WAVE) * pickupRate);
}

export interface WaveIncome {
  readonly gold: number;
  readonly xp: number;
}

export function progressionFloor(wave: number): WaveIncome {
  return {
    gold: Math.round(goldBudget(wave) * PROGRESSION_FLOOR_RATE),
    xp: Math.round(xpToNext(wave) * PROGRESSION_FLOOR_RATE),
  };
}

export function applyProgressionFloor(
  wave: number,
  earned: WaveIncome,
): WaveIncome {
  const floor = progressionFloor(wave);
  return {
    gold: Math.max(earned.gold, floor.gold),
    xp: Math.max(earned.xp, floor.xp),
  };
}

export function gearSellValue(rarity: GearRarity): number {
  return Math.round(GEAR_PRICES[rarity] * GEAR_SELL_RATE);
}

export function gearUpgradeNetCost(
  replaced: GearRarity | null,
  bought: GearRarity,
): number {
  const refund = replaced === null ? 0 : gearSellValue(replaced);
  return GEAR_PRICES[bought] - refund;
}

export function quoteGear(
  rarity: GearRarity,
  wave: number,
  gold: number,
): Quote {
  assertWave(wave);
  if (rarity === "legendary" && wave < LEGENDARY_MIN_WAVE) {
    return reject("zoneLocked");
  }
  return charge(GEAR_PRICES[rarity], gold);
}

export function rerollCost(rerollCount: number): number {
  return SHOP_REROLL_BASE_COST + SHOP_REROLL_COST_STEP * rerollCount;
}

export function quoteReroll(rerollCount: number, gold: number): Quote {
  return charge(rerollCost(rerollCount), gold);
}

function enhanceStepsUpTo(level: EnhanceLevel): readonly EnhanceStep[] {
  return ENHANCE_STEPS.filter((step) => step.level <= level);
}

export function enhanceBonusPct(level: EnhanceLevel): number {
  return enhanceStepsUpTo(level).reduce(
    (total, step) => total + step.bonusPct,
    0,
  );
}

export function enhanceTotalCost(level: EnhanceLevel): number {
  return enhanceStepsUpTo(level).reduce((total, step) => total + step.cost, 0);
}

export function enhanceStepCost(
  level: EnhanceLevel,
  freeLevels = 0,
): number | null {
  const paidStep = level + 1 - freeLevels;
  return ENHANCE_STEPS.find((step) => step.level === paidStep)?.cost ?? null;
}

export function quoteEnhance(
  level: EnhanceLevel,
  zone: ZoneId,
  gold: number,
  freeLevels = 0,
): Quote {
  const next = ENHANCE_STEPS.find((step) => step.level === level + 1);
  if (next === undefined) return reject("capReached");
  if (zone < next.minZone) return reject("zoneLocked");
  return charge(enhanceStepCost(level, freeLevels)!, gold);
}

export function slotResonance<Slot extends GearSlot>(
  slotEnhance: SlotEnhance,
  slot: Slot,
): (typeof MAX_ENHANCE_RESONANCE)[Slot] | null {
  return slotEnhance[slot] === MAX_ENHANCE_LEVEL
    ? MAX_ENHANCE_RESONANCE[slot]
    : null;
}

export function weaponTagResonance(
  slotEnhance: SlotEnhance,
  mainSkillTag: SkillTag,
): TagBonus | null {
  const resonance = slotResonance(slotEnhance, "weapon");
  return resonance === null
    ? null
    : { tag: mainSkillTag, effectPct: resonance.mainTagDamagePct };
}

export function socketCount(rarity: GearRarity, zone: ZoneId): number {
  return rarity === "rare"
    ? RARE_SOCKETS_BY_ZONE[zone]
    : RARITY_SPECS[rarity].maxSockets;
}

export function shieldBreakStunSeconds(
  durations: readonly number[],
): number {
  return Math.min(SHIELD_BREAK_STUN_CAP_SECONDS, Math.max(0, ...durations));
}

export function quoteGem(tier: GemTier, zone: ZoneId, gold: number): Quote {
  const spec = GEM_TIER_SPECS[tier];
  if (zone < spec.minZone) return reject("zoneLocked");
  return charge(spec.cost, gold);
}

export function isSocketEmpty(gear: GearInstance, socketIndex: number): boolean {
  return gear.sockets[socketIndex] === null;
}

export function quoteGemRemoval(
  gear: GearInstance,
  socketIndex: number,
  gold: number,
): Quote {
  if (!gear.sockets[socketIndex]) return reject("invalidTarget");
  return charge(GEM_REMOVE_COST, gold);
}

export function elementChangeCost(previousChanges: number): number {
  return ELEMENT_CHANGE_COSTS[previousChanges] ?? ELEMENT_CHANGE_COSTS[2];
}

export function quoteElementChange(
  gear: GearInstance,
  element: ElementId,
  previousChanges: number,
  gold: number,
): Quote {
  if (element === gear.element) return reject("invalidTarget");
  if (previousChanges >= MAX_ELEMENT_CHANGES_PER_ITEM) {
    return reject("capReached");
  }
  return charge(elementChangeCost(previousChanges), gold);
}

export function reforgeCost(previousReforges: number): number {
  return REFORGE_BASE_COST + REFORGE_COST_STEP * previousReforges;
}

export function quoteReforge(
  gear: GearInstance,
  previousReforges: number,
  hasPendingReforge: boolean,
  gold: number,
): Quote {
  if (hasPendingReforge) return reject("reforgePending");
  if (!RARITY_SPECS[gear.rarity].hasReforgeLine) return reject("invalidTarget");
  if (previousReforges >= MAX_REFORGES_PER_ITEM) return reject("capReached");
  return charge(reforgeCost(previousReforges), gold);
}

export function potionCost(potion: PotionId, owned: number): number {
  return Math.round(
    POTION_SPECS[potion].baseCost * POTION_COST_GROWTH ** owned,
  );
}

export function quotePotion(
  potion: PotionId,
  owned: number,
  zone: ZoneId,
  gold: number,
): Quote {
  if (owned >= STAT_SHOP_CAPS[potion]) return reject("capReached");
  if (owned >= potionPurchaseCap(potion, zone)) return reject("zoneLocked");
  return charge(potionCost(potion, owned), gold);
}

export function potionStats(counts: PotionCounts): readonly StatLine[] {
  return POTIONS.map((potion) => {
    const { stat, value } = POTION_SPECS[potion].bonus;
    return { stat, value: value * counts[potion] };
  });
}

export const GOLD_SINKS = [
  "gear",
  "enhance",
  "gems",
  "forge",
  "potions",
  "event",
] as const;
export type GoldSink = (typeof GOLD_SINKS)[number];

export interface DemandPlan {
  readonly gear: Readonly<Record<GearRarity, number>>;
  readonly intermissionsWithOneReroll: number;
  readonly enhance: SlotEnhance;
  readonly gems: Readonly<Record<GemTier, number>>;
  readonly gemRemovals: number;
  readonly forgedItems: readonly ForgeCounters[];
  readonly potions: PotionCounts;
  readonly eventGold: number;
}

export const P50_DEMAND_PLAN: DemandPlan = {
  gear: { common: 2, uncommon: 3, rare: 2, legendary: 1 },
  intermissionsWithOneReroll: 4,
  enhance: { weapon: 8, robe: 5, hat: 3, boots: 0, charm: 0 },
  gems: { 1: 3, 2: 2, 3: 1 },
  gemRemovals: 1,
  forgedItems: [
    { elementChanges: 2, reforges: 2 },
    { elementChanges: 1, reforges: 1 },
    { elementChanges: 1, reforges: 1 },
  ],
  potions: { lucDan: 4, tocDan: 4, tamDan: 2, huyetDan: 2, thietDan: 1 },
  eventGold: 0,
};

export function sinkDemand(
  plan: DemandPlan = P50_DEMAND_PLAN,
): Readonly<Record<GoldSink, number>> {
  const sum = <T>(items: readonly T[], costOf: (item: T) => number): number =>
    items.reduce((total, item) => total + costOf(item), 0);
  return {
    gear:
      sum(GEAR_RARITIES, (rarity) => GEAR_PRICES[rarity] * plan.gear[rarity]) +
      plan.intermissionsWithOneReroll * rerollCost(0),
    enhance: sum(GEAR_SLOTS, (slot) => enhanceTotalCost(plan.enhance[slot])),
    gems:
      sum(GEM_TIERS, (tier) => GEM_TIER_SPECS[tier].cost * plan.gems[tier]) +
      plan.gemRemovals * GEM_REMOVE_COST,
    forge: sum(
      plan.forgedItems,
      (item) =>
        sumOfFirst(item.elementChanges, elementChangeCost) +
        sumOfFirst(item.reforges, reforgeCost),
    ),
    potions: sum(POTIONS, (potion) =>
      sumOfFirst(plan.potions[potion], (owned) => potionCost(potion, owned)),
    ),
    event: plan.eventGold,
  };
}

export const DEMAND_RATIO_RANGE = { min: 1.18, max: 1.35 } as const;

export function demandRatio(
  plan: DemandPlan = P50_DEMAND_PLAN,
  availableGold: number = usableGold(),
): number {
  const demand = sinkDemand(plan);
  return (
    GOLD_SINKS.reduce((total, sink) => total + demand[sink], 0) / availableGold
  );
}
