import type { ElementId } from "../contracts/elements.ts";
import {
  GEAR_SLOTS,
  RING_BONUSES,
  RING_CLOSED_HIDDEN_SCALE,
  RING_LOCKED_HIDDEN_SCALE,
  RING_LOCKED_PREVIOUS_SCALE,
  RING_OPEN_HIDDEN_SCALE,
  type GearSlot,
  type RingBonusId,
  type RingEvaluation,
  type RingState,
} from "../contracts/gear.ts";
import { elementRelation } from "./elements.ts";

export type RingElements = Readonly<Record<GearSlot, ElementId | null>>;

const HIDDEN_SCALE_BY_STATE: Readonly<Record<RingState, number>> = {
  open: RING_OPEN_HIDDEN_SCALE,
  closed: RING_CLOSED_HIDDEN_SCALE,
  locked: RING_LOCKED_HIDDEN_SCALE,
};

function slotAtOffset(slot: GearSlot, offset: number): GearSlot {
  const count = GEAR_SLOTS.length;
  const index = (GEAR_SLOTS.indexOf(slot) + offset + count) % count;
  return GEAR_SLOTS[index]!;
}

export function previousRingSlot(slot: GearSlot): GearSlot {
  return slotAtOffset(slot, -1);
}

export function nextRingSlot(slot: GearSlot): GearSlot {
  return slotAtOffset(slot, 1);
}

export function ringSlotState(
  previous: ElementId | null,
  current: ElementId | null,
): RingState {
  if (previous === null || current === null) return "closed";
  const relation = elementRelation(previous, current);
  if (relation === "sinh") return "open";
  if (relation === "khac") return "locked";
  return "closed";
}

function ringBonusFor(
  openCount: number,
  lockedCount: number,
): RingBonusId | null {
  if (lockedCount > 0) return null;
  if (openCount >= RING_BONUSES.vienMan.minOpen) return "vienMan";
  if (openCount >= RING_BONUSES.tamTai.minOpen) return "tamTai";
  return null;
}

export function ringDamageMultiplier(bonus: RingBonusId | null): number {
  return bonus === null ? 1 : RING_BONUSES[bonus].damageMultiplier;
}

export function evaluateGearRing(elements: RingElements): RingEvaluation {
  const slots = {} as Record<GearSlot, RingState>;
  const hiddenStatScale = {} as Record<GearSlot, number>;
  let openCount = 0;
  let lockedCount = 0;

  for (const slot of GEAR_SLOTS) {
    const state = ringSlotState(
      elements[previousRingSlot(slot)],
      elements[slot],
    );
    slots[slot] = state;
    hiddenStatScale[slot] = HIDDEN_SCALE_BY_STATE[state];
    if (state === "open") openCount += 1;
    if (state === "locked") lockedCount += 1;
  }

  for (const slot of GEAR_SLOTS) {
    const previous = previousRingSlot(slot);
    if (slots[slot] === "locked" && slots[previous] === "open") {
      hiddenStatScale[previous] *= RING_LOCKED_PREVIOUS_SCALE;
    }
  }

  return {
    slots,
    hiddenStatScale,
    openCount,
    lockedCount,
    bonus: ringBonusFor(openCount, lockedCount),
  };
}
