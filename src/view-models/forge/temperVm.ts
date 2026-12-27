import {
  MAX_ELEMENT_CHANGES_PER_ITEM,
  MAX_REFORGES_PER_ITEM,
} from "../../contracts/economy.ts";
import { ELEMENTS, type ElementId } from "../../contracts/elements.ts";
import type { GearInstance } from "../../contracts/gear.ts";
import type { RunState } from "../../contracts/run.ts";
import {
  canChangeElement,
  canReforgeGear,
  reforgeInfo,
} from "../../rules/forge.ts";
import { findGear, forgeCountersOf } from "../../rules/gearInventory.ts";
import { elementVm, rarityVm, statText, type ElementVm } from "../shared/gearLabels.ts";
import { itemTile, type ItemTileVm } from "../inventory/itemVm.ts";
import { priceVm, type PriceVm } from "../shared/priceVm.ts";
import { ringPreviewVm, type RingPreviewVm } from "./ringPreviewVm.ts";

export interface TemperVm {
  readonly swaps: string;
  readonly elements: readonly ElementVm[];
  readonly reforges: string;
  readonly reforgedStat: string | null;
  readonly reforge: PriceVm;
}

export interface PendingReforgeVm {
  readonly item: ItemTileVm;
  readonly current: string | null;
  readonly offered: string;
}

export function temperVm(state: RunState, gear: GearInstance): TemperVm {
  const { elementChanges } = forgeCountersOf(state, gear.instanceId);
  const info = reforgeInfo(state, gear.instanceId);
  return {
    swaps: `Đã đổi hành ${elementChanges} / ${MAX_ELEMENT_CHANGES_PER_ITEM}`,
    elements: ELEMENTS.filter((id) => id !== gear.element).map(elementVm),
    reforges: `Đã tái luyện ${info.used} / ${info.max}`,
    reforgedStat: gear.reforgedStat ? statText(gear.reforgedStat) : null,
    reforge: priceVm(canReforgeGear(state, gear.instanceId), state.gold, {
      capReached: `Đã tái luyện đủ ${MAX_REFORGES_PER_ITEM} lần`,
      invalidTarget: `Bậc ${rarityVm(gear.rarity).label} không có dòng tái luyện`,
    }),
  };
}

export function elementPreviewVm(
  state: RunState,
  gear: GearInstance,
  element: ElementId,
): RingPreviewVm | null {
  if (element === gear.element) return null;
  const { name } = elementVm(element);
  const check = canChangeElement(state, gear.instanceId, element);
  return ringPreviewVm(state, {
    gear: { ...gear, element },
    title: `Xem trước khi đổi sang hành ${name}`,
    confirmLabel: `Đổi sang ${name}`,
    confirm: priceVm(check, state.gold, {
      capReached: `Đã đổi hành đủ ${MAX_ELEMENT_CHANGES_PER_ITEM} lần`,
    }),
  });
}

export function pendingReforgeVm(state: RunState): PendingReforgeVm | null {
  const pending = state.pendingReforge;
  const gear = pending && findGear(state, pending.instanceId);
  if (!pending || !gear) return null;
  return {
    item: itemTile(gear, state),
    current: gear.reforgedStat ? statText(gear.reforgedStat) : null,
    offered: statText(pending.offeredStat),
  };
}
