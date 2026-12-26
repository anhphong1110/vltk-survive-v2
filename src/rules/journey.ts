import type { PotionCounts } from "../contracts/economy.ts";
import { POTIONS } from "../contracts/economy.ts";
import { GEAR_SLOTS, type GearSlot } from "../contracts/gear.ts";
import type {
  FreeUpgrades,
  RunBoons,
  RunJourney,
  RunState,
} from "../contracts/run.ts";

export function noBoons(): RunBoons {
  return { maxHp: 0, maxHpPct: 0 };
}

export function boostedMaxHp(maxHp: number, boons: RunBoons): number {
  return Math.round((maxHp + boons.maxHp) * (1 + boons.maxHpPct));
}

export function noFreeUpgrades(): FreeUpgrades {
  return {
    potions: Object.fromEntries(
      POTIONS.map((potion) => [potion, 0]),
    ) as PotionCounts,
    enhance: Object.fromEntries(
      GEAR_SLOTS.map((slot) => [slot, 0]),
    ) as Record<GearSlot, number>,
  };
}

export function emptyJourney(): RunJourney {
  return {
    manualIds: [],
    routeOffer: null,
    routeChoices: [],
    eventOffer: null,
    pendingRest: false,
    seenEvents: [],
    eventLevels: 0,
    boons: noBoons(),
    freeUpgrades: noFreeUpgrades(),
  };
}

export function journeyOf(state: RunState): RunJourney {
  return {
    manualIds: state.manualIds,
    routeOffer: state.routeOffer,
    routeChoices: state.routeChoices,
    eventOffer: state.eventOffer,
    pendingRest: state.pendingRest,
    seenEvents: state.seenEvents,
    eventLevels: state.eventLevels,
    boons: state.boons,
    freeUpgrades: state.freeUpgrades,
  };
}
