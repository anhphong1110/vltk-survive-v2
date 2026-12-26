import { GEAR_SLOTS, type GearSlot } from "../../contracts/gear.ts";
import { POTIONS, type PotionCounts } from "../../contracts/economy.ts";
import type { RunInventory, RunState } from "../../contracts/run.ts";

function gearSlots<T>(value: T): Record<GearSlot, T> {
  return Object.fromEntries(GEAR_SLOTS.map((slot) => [slot, value])) as Record<
    GearSlot,
    T
  >;
}

export function emptyInventory(): RunInventory {
  return {
    gear: [],
    nextGearInstanceId: 0,
    equipped: gearSlots(null),
    slotEnhance: gearSlots(0 as const),
    gems: [],
    potions: Object.fromEntries(
      POTIONS.map((potion) => [potion, 0]),
    ) as PotionCounts,
    forgeCounters: {},
  };
}

export function inventoryOf(state: RunInventory | RunState): RunInventory {
  const {
    gear,
    nextGearInstanceId,
    equipped,
    slotEnhance,
    gems,
    potions,
    forgeCounters,
  } = state;
  return {
    gear,
    nextGearInstanceId,
    equipped,
    slotEnhance,
    gems,
    potions,
    forgeCounters,
  };
}
