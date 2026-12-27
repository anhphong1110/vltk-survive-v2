import { ENHANCE_STEPS } from "../../contracts/economy.ts";
import {
  GEAR_SLOTS,
  MAX_ENHANCE_LEVEL,
  type EnhanceLevel,
  type GearSlot,
} from "../../contracts/gear.ts";
import type { RunState } from "../../contracts/run.ts";
import { scaledBaseStats } from "../../data/gear/aggregate.ts";
import { canEnhanceSlot, previewEnhanceSlot } from "../../rules/forge.ts";
import { findGear } from "../../rules/gearInventory.ts";
import { resonanceText } from "../shared/effectText.ts";
import {
  percentText,
  SLOT_LABELS,
  STAT_LABELS,
  statValue,
} from "../shared/gearLabels.ts";
import { itemTile, type ItemTileVm } from "../inventory/itemVm.ts";
import { priceVm, type PriceVm } from "../shared/priceVm.ts";

export interface StatStepVm {
  readonly label: string;
  readonly from: string;
  readonly to: string;
}

export interface EnhanceRowVm {
  readonly slot: GearSlot;
  readonly slotLabel: string;
  readonly item: ItemTileVm | null;
  readonly level: number;
  readonly nextLevel: number | null;
  readonly bonus: string;
  readonly gains: readonly StatStepVm[];
  readonly milestone: string;
  readonly resonant: boolean;
  readonly buy: PriceVm;
}

function statGains(
  state: RunState,
  slot: GearSlot,
  nextLevel: EnhanceLevel | null,
): StatStepVm[] {
  const id = state.equipped[slot];
  const item = id === null ? undefined : findGear(state, id);
  if (!item || nextLevel === null) return [];
  const current = scaledBaseStats(item, state.slotEnhance);
  const next = scaledBaseStats(item, {
    ...state.slotEnhance,
    [slot]: nextLevel,
  });
  return current.map(({ stat, value }, index) => ({
    label: STAT_LABELS[stat],
    from: statValue(stat, value),
    to: statValue(stat, next[index]!.value),
  }));
}

function enhanceRow(state: RunState, slot: GearSlot): EnhanceRowVm {
  const preview = previewEnhanceSlot(state, slot);
  const { currentLevel, nextLevel, nextBonusPct } = preview;
  const id = state.equipped[slot];
  const item = id === null ? undefined : findGear(state, id);
  const step = ENHANCE_STEPS.find((entry) => entry.level === nextLevel);
  const current = `+${percentText(preview.currentBonusPct)}`;
  const resonance = `Cộng hưởng +${MAX_ENHANCE_LEVEL}: ${resonanceText(preview.resonance)}`;
  const resonant = currentLevel === MAX_ENHANCE_LEVEL;
  return {
    slot,
    slotLabel: SLOT_LABELS[slot],
    item: item ? itemTile(item, state) : null,
    level: currentLevel,
    nextLevel,
    bonus:
      nextBonusPct === null
        ? `Chỉ số gốc của ô ${current}`
        : `Chỉ số gốc của ô ${current} → +${percentText(nextBonusPct)}`,
    gains: statGains(state, slot, nextLevel),
    milestone: resonant
      ? `✦ ${resonance} (đang bật)`
      : preview.activatesResonance
        ? `✦ Lên +${MAX_ENHANCE_LEVEL} kích hoạt ${resonance}`
        : `○ ${resonance}`,
    resonant,
    buy: priceVm(canEnhanceSlot(state, slot), state.gold, {
      capReached: `Đã +${MAX_ENHANCE_LEVEL} tối đa`,
      zoneLocked: `+${nextLevel} mở ở vùng ${step?.minZone}`,
    }),
  };
}

export function enhanceRows(state: RunState): EnhanceRowVm[] {
  return GEAR_SLOTS.map((slot) => enhanceRow(state, slot));
}
