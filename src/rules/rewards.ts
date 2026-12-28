import type { RunEvent } from "../contracts/commands.ts";
import type { PotionId } from "../contracts/economy.ts";
import { ENHANCE_STEPS, potionPurchaseCap } from "../contracts/economy.ts";
import {
  GEAR_SLOTS,
  type EnhanceLevel,
  type GearRarity,
  type GearSlot,
} from "../contracts/gear.ts";
import { HEAL_AT_REST } from "../contracts/hero.ts";
import { goldBudget } from "../contracts/powerCurve.ts";
import type { RunState } from "../contracts/run.ts";
import { zoneOfWave } from "../contracts/waves.ts";
import type { RewardOutcome } from "../data/schema/routes.ts";
import type { Applied } from "./actions.ts";
import { eligibleManuals, rollGear, rollGem, rollManual } from "./loot.ts";

export interface JourneyContext {
  readonly maxHp: number;
  readonly canLevelUp: boolean;
}

export function isFullHp(hp: number, maxHp: number): boolean {
  return Math.round(hp) >= Math.round(maxHp);
}

export function budgetGold(budgetPct: number, wave: number): number {
  return Math.round(budgetPct * goldBudget(wave));
}

export function rewardGoldAmount(
  reward: Extract<RewardOutcome, { kind: "gold" }>,
  wave: number,
): number {
  const amount = budgetGold(reward.budgetPct, wave);
  return Math.min(reward.maxGold ?? Number.POSITIVE_INFINITY, amount);
}

export function healAmount(hp: number, maxHp: number, pct: number): number {
  return Math.max(0, Math.min(maxHp - hp, Math.round(maxHp * pct)));
}

export function restHeal(hp: number, maxHp: number): number {
  return healAmount(hp, maxHp, HEAL_AT_REST);
}

export function lowestEnhanceSlot(
  state: Pick<RunState, "slotEnhance" | "wave">,
): GearSlot | null {
  const zone = zoneOfWave(state.wave);
  let lowest: GearSlot | null = null;
  for (const slot of GEAR_SLOTS) {
    const level = state.slotEnhance[slot];
    const next = ENHANCE_STEPS.find((step) => step.level === level + 1);
    if (next === undefined || next.minZone > zone) continue;
    if (lowest === null || level < state.slotEnhance[lowest]) lowest = slot;
  }
  return lowest;
}

export function weaponRarityAt(
  reward: Extract<RewardOutcome, { kind: "zoneTieredWeapon" }>,
  wave: number,
): GearRarity {
  return zoneOfWave(wave) <= 2 ? reward.earlyRarity : reward.lateRarity;
}

export function potionFits(
  state: RunState,
  potionId: PotionId,
  count: number,
): boolean {
  const cap = potionPurchaseCap(potionId, zoneOfWave(state.wave));
  return state.potions[potionId] + count <= cap;
}

export function rewardAvailable(
  state: RunState,
  reward: RewardOutcome,
  context: JourneyContext,
): boolean {
  switch (reward.kind) {
    case "levelUp":
      return context.canLevelUp;
    case "potion":
      return potionFits(state, reward.potionId, reward.count);
    case "enhanceLowestSlot":
      return lowestEnhanceSlot(state) !== null;
    case "randomManual":
      return eligibleManuals(state).length > 0;
    default:
      return true;
  }
}

function withGold(state: RunState, amount: number): Applied {
  return {
    state: { ...state, gold: state.gold + amount },
    events: [{ type: "goldChanged", delta: amount, reason: "event" }],
  };
}

function withHeal(
  state: RunState,
  reward: Extract<RewardOutcome, { kind: "heal" }>,
  { maxHp }: JourneyContext,
): Applied {
  const { hp } = state.hero;
  const bonus = reward.fullHpMaxHpBonus;
  if (bonus !== undefined && isFullHp(hp, maxHp)) {
    const boons = { ...state.boons, maxHp: state.boons.maxHp + bonus };
    return {
      state: { ...state, boons },
      events: [{ type: "maxHpRaised", amount: bonus }],
    };
  }
  const amount = healAmount(hp, maxHp, reward.maxHpPct);
  return {
    state: { ...state, hero: { ...state.hero, hp: hp + amount } },
    events: [{ type: "heroHealed", amount }],
  };
}

function withLevels(state: RunState, count: number): Applied {
  const level = state.hero.level + count;
  const unspentSkillPoints = state.hero.unspentSkillPoints + count;
  return {
    state: {
      ...state,
      hero: { ...state.hero, level, unspentSkillPoints },
      eventLevels: state.eventLevels + count,
    },
    events: [{ type: "leveledUp", level }],
  };
}

function withGear(
  state: RunState,
  rarity: GearRarity,
  slot: GearSlot | null,
): Applied {
  const rolled = rollGear(state, rarity, slot);
  return {
    state: { ...rolled.state, gear: [...rolled.state.gear, rolled.value] },
    events: [{ type: "gearAcquired", gear: rolled.value }],
  };
}

function withGems(
  state: RunState,
  reward: Extract<RewardOutcome, { kind: "gem" }>,
): Applied {
  let next = state;
  const events: RunEvent[] = [];
  for (let index = 0; index < reward.count; index += 1) {
    const rolled = rollGem(next, reward.tier);
    next = { ...rolled.state, gems: [...rolled.state.gems, rolled.value] };
    events.push({ type: "gemAcquired", gemId: rolled.value });
  }
  return { state: next, events };
}

function withPotion(
  state: RunState,
  potionId: PotionId,
  count: number,
): Applied {
  const owned = state.potions[potionId] + count;
  const { potions } = state.freeUpgrades;
  return {
    state: {
      ...state,
      potions: { ...state.potions, [potionId]: owned },
      freeUpgrades: {
        ...state.freeUpgrades,
        potions: { ...potions, [potionId]: potions[potionId] + count },
      },
    },
    events: [{ type: "potionGranted", potionId, count: owned }],
  };
}

function withEnhance(state: RunState, levels: number): Applied {
  let next = state;
  const events: RunEvent[] = [];
  for (let index = 0; index < levels; index += 1) {
    const slot = lowestEnhanceSlot(next);
    if (slot === null) break;
    const level = (next.slotEnhance[slot] + 1) as EnhanceLevel;
    const { enhance } = next.freeUpgrades;
    next = {
      ...next,
      slotEnhance: { ...next.slotEnhance, [slot]: level },
      freeUpgrades: {
        ...next.freeUpgrades,
        enhance: { ...enhance, [slot]: enhance[slot] + 1 },
      },
    };
    events.push({ type: "slotEnhanced", slot, level });
  }
  return { state: next, events };
}

function withManual(state: RunState): Applied {
  const rolled = rollManual(state);
  return {
    state: {
      ...rolled.state,
      manualIds: [...rolled.state.manualIds, rolled.value],
    },
    events: [{ type: "manualLearned", manualId: rolled.value }],
  };
}

export function applyReward(
  state: RunState,
  reward: RewardOutcome,
  context: JourneyContext,
): Applied {
  switch (reward.kind) {
    case "gold":
      return withGold(state, rewardGoldAmount(reward, state.wave));
    case "heal":
      return withHeal(state, reward, context);
    case "levelUp":
      return withLevels(state, reward.count);
    case "gear":
      return withGear(state, reward.rarity, reward.slot);
    case "zoneTieredWeapon":
      return withGear(state, weaponRarityAt(reward, state.wave), "weapon");
    case "gem":
      return withGems(state, reward);
    case "potion":
      return withPotion(state, reward.potionId, reward.count);
    case "enhanceLowestSlot":
      return withEnhance(state, reward.levels);
    case "randomManual":
      return withManual(state);
  }
}

export function applyRewards(
  state: RunState,
  rewards: readonly RewardOutcome[],
  context: JourneyContext,
): Applied {
  return rewards.reduce<Applied>(
    (applied, reward) => {
      const next = applyReward(applied.state, reward, context);
      return {
        state: next.state,
        events: [...applied.events, ...next.events],
      };
    },
    { state, events: [] },
  );
}
