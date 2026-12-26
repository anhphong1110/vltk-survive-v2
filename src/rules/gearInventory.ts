import {
  GEAR_SLOTS,
  MAX_ENHANCE_RESONANCE,
  type ElementId,
  type EnhanceLevel,
  type ForgeCounters,
  type GearDefId,
  type GearInstance,
  type GearInstanceId,
  type GearSlot,
  type LegendaryEffectId,
  type RingEvaluation,
  type RunState,
} from "../contracts/index.ts";
import { LEGENDARY_TEMPLATE_SPECS } from "../data/gear/legendaryTemplates.ts";
import {
  REGULAR_TEMPLATE_SPECS,
  SET_TEMPLATE_SPECS,
} from "../data/gear/templates.ts";
import type { GearTemplateSpec } from "../data/schema.ts";
import { slotResonance } from "./economy.ts";
import { evaluateGearRing, type RingElements } from "./gearRing.ts";

export const DROPPABLE_TEMPLATES: readonly GearTemplateSpec[] = [
  ...REGULAR_TEMPLATE_SPECS,
  ...SET_TEMPLATE_SPECS,
  ...LEGENDARY_TEMPLATE_SPECS,
];

export type GearHolder = Pick<RunState, "gear" | "equipped">;

export function legendaryEffectOf(defId: GearDefId): LegendaryEffectId | null {
  const template = DROPPABLE_TEMPLATES.find((gear) => gear.defId === defId);
  return template?.legendaryEffectId ?? null;
}

export function findGear(
  state: Pick<RunState, "gear">,
  instanceId: GearInstanceId,
): GearInstance | undefined {
  return state.gear.find((item) => item.instanceId === instanceId);
}

export function replaceGear(state: RunState, next: GearInstance): RunState {
  return {
    ...state,
    gear: state.gear.map((item) =>
      item.instanceId === next.instanceId ? next : item,
    ),
  };
}

export function isEquipped(
  state: Pick<RunState, "equipped">,
  instanceId: GearInstanceId,
): boolean {
  return GEAR_SLOTS.some((slot) => state.equipped[slot] === instanceId);
}

export function equippedLegendaryEffects(
  state: GearHolder,
): ReadonlySet<LegendaryEffectId> {
  const effects = new Set<LegendaryEffectId>();
  for (const item of state.gear) {
    if (!isEquipped(state, item.instanceId)) continue;
    const effect = legendaryEffectOf(item.defId);
    if (effect !== null) effects.add(effect);
  }
  return effects;
}

export function forgeCountersOf(
  state: RunState,
  instanceId: GearInstanceId,
): ForgeCounters {
  return (
    state.forgeCounters[instanceId] ?? { elementChanges: 0, reforges: 0 }
  );
}

export function ringWearing(
  state: GearHolder,
  worn?: GearInstance,
): RingEvaluation {
  const elements = {} as Record<GearSlot, ElementId | null>;
  for (const slot of GEAR_SLOTS) {
    const id = state.equipped[slot];
    elements[slot] =
      id === null ? null : (findGear(state, id)?.element ?? null);
  }
  if (worn !== undefined) elements[worn.slot] = worn.element;
  return evaluateGearRing(elements satisfies RingElements);
}

export interface RingPreview {
  readonly isEquipped: boolean;
  readonly currentRing: RingEvaluation;
  readonly nextRing: RingEvaluation;
  readonly ringIfEquipped: RingEvaluation;
}

export function ringPreview(
  state: GearHolder,
  changed?: GearInstance,
): RingPreview {
  const worn =
    changed !== undefined && isEquipped(state, changed.instanceId);
  const currentRing = ringWearing(state);
  const ringIfEquipped = ringWearing(state, changed);
  return {
    isEquipped: worn,
    currentRing,
    nextRing: worn ? ringIfEquipped : currentRing,
    ringIfEquipped,
  };
}

export interface SlotResonanceInfo {
  readonly level: EnhanceLevel;
  readonly active: boolean;
  readonly bonus: (typeof MAX_ENHANCE_RESONANCE)[GearSlot];
}

export function slotResonanceInfo(
  state: Pick<RunState, "slotEnhance">,
  slot: GearSlot,
): SlotResonanceInfo {
  return {
    level: state.slotEnhance[slot],
    active: slotResonance(state.slotEnhance, slot) !== null,
    bonus: MAX_ENHANCE_RESONANCE[slot],
  };
}
