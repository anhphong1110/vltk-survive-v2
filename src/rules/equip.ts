import type {
  GearInstance,
  GearInstanceId,
  GearSlot,
  RunState,
} from "../contracts/index.ts";
import {
  INTERMISSION_PHASES,
  perform,
  phaseRefusal,
  refuse,
  type ActionCheck,
  type ActionResult,
} from "./actions.ts";
import {
  findGear,
  isEquipped,
  legendaryEffectOf,
  type GearHolder,
} from "./gearInventory.ts";

export type EquipState = Pick<RunState, "phase"> & GearHolder;

export function duplicateLegendarySlot(
  state: GearHolder,
  gear: GearInstance,
): GearSlot | null {
  const effect = legendaryEffectOf(gear.defId);
  if (effect === null) return null;
  const clash = state.gear.find(
    (item) =>
      item.slot !== gear.slot &&
      isEquipped(state, item.instanceId) &&
      legendaryEffectOf(item.defId) === effect,
  );
  return clash?.slot ?? null;
}

export function canEquipGear(
  state: EquipState,
  instanceId: GearInstanceId,
): ActionCheck<{ slot: GearSlot }> {
  const blocked = phaseRefusal(state, INTERMISSION_PHASES);
  if (blocked) return blocked;
  const gear = findGear(state, instanceId);
  if (gear === undefined || isEquipped(state, instanceId)) {
    return refuse("invalidTarget");
  }
  if (duplicateLegendarySlot(state, gear) !== null) {
    return refuse("legendaryAlreadyEquipped");
  }
  return { ok: true, cost: 0, slot: gear.slot };
}

export function equipGear(
  state: RunState,
  instanceId: GearInstanceId,
): ActionResult {
  const check = canEquipGear(state, instanceId);
  return perform(state, "equipGear", check, ({ slot }) => ({
    state: {
      ...state,
      equipped: { ...state.equipped, [slot]: instanceId },
    },
    events: [{ type: "gearEquipped", slot, instanceId }],
  }));
}

export function canUnequipGear(state: EquipState, slot: GearSlot): ActionCheck {
  const blocked = phaseRefusal(state, INTERMISSION_PHASES);
  if (blocked) return blocked;
  return state.equipped[slot] === null
    ? refuse("invalidTarget")
    : { ok: true, cost: 0 };
}

export function unequipGear(state: RunState, slot: GearSlot): ActionResult {
  const check = canUnequipGear(state, slot);
  return perform(state, "unequipGear", check, () => ({
    state: { ...state, equipped: { ...state.equipped, [slot]: null } },
    events: [{ type: "gearEquipped", slot, instanceId: null }],
  }));
}
