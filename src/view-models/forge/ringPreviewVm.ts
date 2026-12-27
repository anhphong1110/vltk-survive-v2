import type { GearInstance } from "../../contracts/gear.ts";
import type { RunState } from "../../contracts/run.ts";
import {
  findGear,
  replaceGear,
  slotResonanceInfo,
} from "../../rules/gearInventory.ts";
import { resonanceText } from "../shared/effectText.ts";
import { SLOT_LABELS } from "../shared/gearLabels.ts";
import { ringView, type RingViewVm } from "../inventory/inventoryVm.ts";
import type { PriceVm } from "../shared/priceVm.ts";
import { statChanges, type StatChangeVm } from "../inventory/swapVm.ts";

export interface RingPreviewVm extends RingViewVm {
  readonly title: string;
  readonly edgeChanges: readonly string[];
  readonly changes: readonly StatChangeVm[];
  readonly resonance: string;
  readonly confirmLabel: string;
  readonly confirm: PriceVm;
}

export interface PreviewRequest {
  readonly title: string;
  readonly gear: GearInstance;
  readonly confirmLabel: string;
  readonly confirm: PriceVm;
}

export function ringOf(state: RunState): RingViewVm {
  const { hero, wave, phase } = state;
  return ringView({ inventory: state, hero, wave, phase });
}

function worn(state: RunState, gear: GearInstance): RunState {
  const equipped = { ...state.equipped, [gear.slot]: gear.instanceId };
  return { ...replaceGear(state, gear), equipped };
}

function resonanceLine(state: RunState, gear: GearInstance): string {
  const { active, bonus, level } = slotResonanceInfo(state, gear.slot);
  const slot = SLOT_LABELS[gear.slot];
  return active
    ? `✦ Cộng hưởng +8 ô ${slot} đang bật: ${resonanceText(bonus)}`
    : `○ Ô ${slot} +${level}, cộng hưởng +8 (${resonanceText(bonus)}) chưa bật`;
}

export function ringPreviewVm(
  state: RunState,
  { gear, title, confirmLabel, confirm }: PreviewRequest,
): RingPreviewVm {
  const equipped = state.equipped[gear.slot] === gear.instanceId;
  const current = findGear(state, gear.instanceId)!;
  const before = worn(state, current);
  const after = worn(state, gear);
  const previous = ringOf(before).edges;
  const next = ringOf(after);
  const edgeChanges = next.edges.flatMap((edge, index) => {
    const old = previous[index]!;
    if (old.state === edge.state) return [];
    return [`${edge.label} (trước: ${old.stateText})`];
  });
  return {
    ...next,
    title: equipped ? title : `${title} (nếu mặc món này)`,
    edgeChanges,
    changes: statChanges(before, after),
    resonance: resonanceLine(after, gear),
    confirmLabel,
    confirm,
  };
}
