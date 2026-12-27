import {
  createRng,
  ENHANCE_STEPS,
  MAX_ELEMENT_CHANGES_PER_ITEM,
  MAX_ENHANCE_LEVEL,
  MAX_ENHANCE_RESONANCE,
  MAX_REFORGES_PER_ITEM,
  RARITY_SPECS,
  REFORGE_ROLL_FLOOR_PCT,
  zoneOfWave,
  type CommandRejection,
  type ElementId,
  type EnhanceLevel,
  type GearInstance,
  type GearInstanceId,
  type GearSlot,
  type Rng,
  type RunState,
  type StatLine,
} from "../contracts/index.ts";
import { REFORGE_POOL_SPECS } from "../data/gear/gems.ts";
import type { ReforgeLineSpec } from "../data/schema.ts";
import {
  FORGE_PHASES,
  perform,
  phaseRefusal,
  refuse,
  spendGold,
  type ActionCheck,
  type ActionResult,
} from "./actions.ts";
import {
  elementChangeCost,
  enhanceBonusPct,
  enhanceStepCost,
  quoteElementChange,
  quoteEnhance,
  quoteReforge,
  reforgeCost,
} from "./economy.ts";
import {
  findGear,
  forgeCountersOf,
  replaceGear,
  ringPreview,
  type RingPreview,
} from "./gearInventory.ts";

export * from "./forgeSockets.ts";

export function canEnhanceSlot(
  state: RunState,
  slot: GearSlot,
): ActionCheck<{ nextLevel: EnhanceLevel }> {
  const blocked = phaseRefusal(state, FORGE_PHASES);
  if (blocked) return blocked;
  const level = state.slotEnhance[slot];
  const next = ENHANCE_STEPS.find((step) => step.level === level + 1);
  const free = state.freeUpgrades.enhance[slot];
  const quote = quoteEnhance(level, zoneOfWave(state.wave), state.gold, free);
  if (!quote.ok) {
    return refuse(quote.reason, enhanceStepCost(level, free) ?? undefined);
  }
  return { ...quote, nextLevel: next!.level };
}

export function enhanceSlot(state: RunState, slot: GearSlot): ActionResult {
  const check = canEnhanceSlot(state, slot);
  return perform(state, "enhanceSlot", check, ({ cost, nextLevel }) => {
    const paid = spendGold(state, cost, "enhance", "enhance");
    return {
      state: {
        ...paid.state,
        slotEnhance: { ...state.slotEnhance, [slot]: nextLevel },
      },
      events: [
        ...paid.events,
        { type: "slotEnhanced", slot, level: nextLevel },
      ],
    };
  });
}

export interface EnhancePreview {
  readonly slot: GearSlot;
  readonly currentLevel: EnhanceLevel;
  readonly nextLevel: EnhanceLevel | null;
  readonly currentBonusPct: number;
  readonly nextBonusPct: number | null;
  readonly cost: number | null;
  readonly activatesResonance: boolean;
  readonly resonance: (typeof MAX_ENHANCE_RESONANCE)[GearSlot];
  readonly canAfford: boolean;
  readonly reason: CommandRejection | null;
}

export function previewEnhanceSlot(
  state: RunState,
  slot: GearSlot,
): EnhancePreview {
  const currentLevel = state.slotEnhance[slot];
  const next = ENHANCE_STEPS.find((step) => step.level === currentLevel + 1);
  const check = canEnhanceSlot(state, slot);
  const cost =
    next === undefined
      ? null
      : enhanceStepCost(currentLevel, state.freeUpgrades.enhance[slot]);
  return {
    slot,
    currentLevel,
    nextLevel: next?.level ?? null,
    currentBonusPct: enhanceBonusPct(currentLevel),
    nextBonusPct: next ? enhanceBonusPct(next.level) : null,
    cost,
    activatesResonance: next?.level === MAX_ENHANCE_LEVEL,
    resonance: MAX_ENHANCE_RESONANCE[slot],
    canAfford: cost !== null && state.gold >= cost,
    reason: check.ok ? null : check.reason,
  };
}

export function canChangeElement(
  state: RunState,
  instanceId: GearInstanceId,
  element: ElementId,
): ActionCheck<{ gear: GearInstance }> {
  const blocked = phaseRefusal(state, FORGE_PHASES);
  if (blocked) return blocked;
  const gear = findGear(state, instanceId);
  if (gear === undefined) return refuse("invalidTarget");
  const { elementChanges } = forgeCountersOf(state, instanceId);
  const quote = quoteElementChange(gear, element, elementChanges, state.gold);
  if (quote.ok) return { ...quote, gear };
  return refuse(
    quote.reason,
    elementChanges < MAX_ELEMENT_CHANGES_PER_ITEM
      ? elementChangeCost(elementChanges)
      : undefined,
  );
}

export function changeElement(
  state: RunState,
  instanceId: GearInstanceId,
  element: ElementId,
): ActionResult {
  const check = canChangeElement(state, instanceId, element);
  return perform(state, "changeElement", check, ({ cost, gear }) => {
    const paid = spendGold(state, cost, "changeElement", "reforge");
    const counters = forgeCountersOf(state, instanceId);
    return {
      state: {
        ...replaceGear(paid.state, { ...gear, element }),
        forgeCounters: {
          ...state.forgeCounters,
          [instanceId]: {
            ...counters,
            elementChanges: counters.elementChanges + 1,
          },
        },
      },
      events: [
        ...paid.events,
        { type: "elementChanged", instanceId, element },
      ],
    };
  });
}

export interface ElementChangePreview extends RingPreview {
  readonly cost: number | null;
  readonly changesUsed: number;
  readonly maxChanges: number;
  readonly canAfford: boolean;
  readonly reason: CommandRejection | null;
}

export function previewElementChange(
  state: RunState,
  instanceId: GearInstanceId,
  element: ElementId,
): ElementChangePreview {
  const gear = findGear(state, instanceId);
  const check = canChangeElement(state, instanceId, element);
  const { elementChanges } = forgeCountersOf(state, instanceId);
  const cost = check.cost ?? null;
  return {
    ...ringPreview(state, gear && { ...gear, element }),
    cost,
    changesUsed: elementChanges,
    maxChanges: MAX_ELEMENT_CHANGES_PER_ITEM,
    canAfford: cost !== null && state.gold >= cost,
    reason: check.ok ? null : check.reason,
  };
}

export function canReforgeGear(
  state: RunState,
  instanceId: GearInstanceId,
): ActionCheck<{ gear: GearInstance }> {
  const blocked = phaseRefusal(state, FORGE_PHASES);
  if (blocked) return blocked;
  if (state.pendingReforge !== null) return refuse("reforgePending");
  const gear = findGear(state, instanceId);
  if (gear === undefined) return refuse("invalidTarget");
  const { reforges } = forgeCountersOf(state, instanceId);
  const quote = quoteReforge(gear, reforges, false, state.gold);
  if (quote.ok) return { ...quote, gear };
  return refuse(
    quote.reason,
    quote.reason === "notEnoughGold" ? reforgeCost(reforges) : undefined,
  );
}

export interface ReforgeInfo {
  readonly used: number;
  readonly max: number;
  readonly nextCost: number | null;
  readonly hasPending: boolean;
  readonly canReforge: boolean;
  readonly reason: CommandRejection | null;
}

export function reforgeInfo(
  state: RunState,
  instanceId: GearInstanceId,
): ReforgeInfo {
  const gear = findGear(state, instanceId);
  const { reforges } = forgeCountersOf(state, instanceId);
  const check = canReforgeGear(state, instanceId);
  const hasNext =
    gear !== undefined &&
    RARITY_SPECS[gear.rarity].hasReforgeLine &&
    reforges < MAX_REFORGES_PER_ITEM;
  return {
    used: reforges,
    max: MAX_REFORGES_PER_ITEM,
    nextCost: hasNext ? reforgeCost(reforges) : null,
    hasPending: state.pendingReforge?.instanceId === instanceId,
    canReforge: check.ok,
    reason: check.ok ? null : check.reason,
  };
}

function rollReforgeValue(rng: Rng, { min, max }: ReforgeLineSpec): number {
  const stepsPerUnit = max < 1 ? 1000 : 1;
  const low = Math.round(min * stepsPerUnit);
  const high = Math.round(max * stepsPerUnit);
  const floor =
    low + Math.ceil(((high - low) * REFORGE_ROLL_FLOOR_PCT) / 100);
  return rng.nextInt(floor, high + 1) / stepsPerUnit;
}

function rollReforgeStat(
  rng: Rng,
  { slot, reforgedStat }: GearInstance,
): StatLine {
  const lines = REFORGE_POOL_SPECS.find(
    (pool) => pool.slot === slot,
  )!.lines.filter(({ stat }) => stat !== reforgedStat?.stat);
  const line = lines[rng.nextInt(0, lines.length)]!;
  return { stat: line.stat, value: rollReforgeValue(rng, line) };
}

export function reforgeGear(
  state: RunState,
  instanceId: GearInstanceId,
): ActionResult {
  const check = canReforgeGear(state, instanceId);
  return perform(state, "reforge", check, ({ cost, gear }) => {
    const paid = spendGold(state, cost, "reforge", "reforge");
    const counters = forgeCountersOf(state, instanceId);
    const rng = createRng(state.rng.forge);
    const offeredStat = rollReforgeStat(rng, gear);
    return {
      state: {
        ...paid.state,
        forgeCounters: {
          ...state.forgeCounters,
          [instanceId]: { ...counters, reforges: counters.reforges + 1 },
        },
        pendingReforge: { instanceId, offeredStat },
        rng: { ...state.rng, forge: rng.snapshot() },
      },
      events: [
        ...paid.events,
        { type: "reforgeOffered", instanceId, offeredStat },
      ],
    };
  });
}

export function canResolveReforge(state: RunState): ActionCheck {
  const blocked = phaseRefusal(state, FORGE_PHASES);
  if (blocked) return blocked;
  return state.pendingReforge === null
    ? refuse("invalidTarget")
    : { ok: true, cost: 0 };
}

export function resolveReforge(
  state: RunState,
  keep: "current" | "offered",
): ActionResult {
  const check = canResolveReforge(state);
  return perform(state, "resolveReforge", check, () => {
    const { instanceId, offeredStat } = state.pendingReforge!;
    const gear = findGear(state, instanceId);
    const resolved =
      gear && keep === "offered"
        ? { ...gear, reforgedStat: offeredStat }
        : gear;
    const applied = resolved ? replaceGear(state, resolved) : state;
    const stat = resolved?.reforgedStat ?? null;
    return {
      state: { ...applied, pendingReforge: null },
      events: [{ type: "reforgeResolved", instanceId, stat }],
    };
  });
}
