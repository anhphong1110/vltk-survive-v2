import type { ElementId } from "../../contracts/elements.ts";
import {
  GEAR_SLOTS,
  type GearInstance,
  type GearSlot,
} from "../../contracts/gear.ts";
import type { RunState } from "../../contracts/run.ts";
import { findGear, isEquipped } from "../../rules/gearInventory.ts";
import { canRerollShop, nextRerollPrice } from "../../rules/shop.ts";
import { enhanceRows, type EnhanceRowVm } from "../forge/enhanceVm.ts";
import type { RingPreviewVm } from "../forge/ringPreviewVm.ts";
import {
  gemBench,
  socketPreviewVm,
  type GemBenchVm,
  type SocketRequest,
} from "../forge/socketVm.ts";
import {
  elementPreviewVm,
  pendingReforgeVm,
  temperVm,
  type PendingReforgeVm,
  type TemperVm,
} from "../forge/temperVm.ts";
import {
  itemDetail,
  itemTile,
  type ItemDetailVm,
  type ItemTileVm,
} from "../inventory/itemVm.ts";
import { priceVm, type PriceVm } from "../shared/priceVm.ts";
import { pillCards, type PillCardVm } from "./pillsVm.ts";
import {
  sellEntries,
  shopCards,
  type SellEntryVm,
  type ShopCardVm,
} from "./shelfVm.ts";
import { statsVm, type StatsVm } from "../inventory/statsVm.ts";

export type { EnhanceRowVm } from "../forge/enhanceVm.ts";
export type { RingPreviewVm } from "../forge/ringPreviewVm.ts";
export type {
  GemBenchVm,
  SocketRequest,
  SocketVm,
} from "../forge/socketVm.ts";
export type { PendingReforgeVm, TemperVm } from "../forge/temperVm.ts";
export type { PriceVm } from "../shared/priceVm.ts";
export type { PillCardVm } from "./pillsVm.ts";
export type {
  SellEntryVm,
  ShopCardVm,
  ShopGearCardVm,
  ShopGemCardVm,
  ShopLockedCardVm,
} from "./shelfVm.ts";

export interface ShopVm {
  readonly gold: number;
  readonly clearedStage: number;
  readonly nextStage: number;
  readonly reroll: PriceVm;
  readonly cards: readonly ShopCardVm[];
  readonly bag: readonly SellEntryVm[];
  readonly pills: readonly PillCardVm[];
  readonly stats: StatsVm;
}

export type ForgeTab = "enhance" | "gems" | "temper";

export interface ForgeSelection {
  readonly tab: ForgeTab;
  readonly slot: GearSlot;
  readonly instanceId: number | null;
  readonly socket: SocketRequest | null;
  readonly element: ElementId | null;
}

export const DEFAULT_FORGE_SELECTION: ForgeSelection = {
  tab: "enhance",
  slot: "weapon",
  instanceId: null,
  socket: null,
  element: null,
};

export interface ForgeVm {
  readonly gold: number;
  readonly nextStage: number;
  readonly tab: ForgeTab;
  readonly slot: GearSlot;
  readonly enhance: readonly EnhanceRowVm[];
  readonly items: readonly ItemTileVm[];
  readonly item: ItemDetailVm | null;
  readonly bench: GemBenchVm | null;
  readonly temper: TemperVm | null;
  readonly preview: RingPreviewVm | null;
  readonly socket: SocketRequest | null;
  readonly element: ElementId | null;
  readonly pending: PendingReforgeVm | null;
  readonly leaveBlocked: string | null;
}

export function shopVm(state: RunState): ShopVm {
  const price = state.shop && nextRerollPrice(state.shop, state.relicId);
  const reroll = priceVm(canRerollShop(state), state.gold);
  return {
    gold: state.gold,
    clearedStage: state.wave,
    nextStage: state.wave + 1,
    reroll: { ...reroll, price },
    cards: shopCards(state),
    bag: sellEntries(state),
    pills: pillCards(state),
    stats: statsVm(state),
  };
}

function benchItems(state: RunState): GearInstance[] {
  const equipped = GEAR_SLOTS.flatMap((slot) => {
    const id = state.equipped[slot];
    return (id === null ? undefined : findGear(state, id)) ?? [];
  });
  const bag = state.gear.filter((item) => !isEquipped(state, item.instanceId));
  return [...equipped, ...bag];
}

function selectedItem(
  items: readonly GearInstance[],
  { instanceId, slot }: ForgeSelection,
): GearInstance | undefined {
  return (
    items.find((item) => item.instanceId === instanceId) ??
    items.find((item) => item.slot === slot) ??
    items[0]
  );
}

function previewFor(
  state: RunState,
  gear: GearInstance,
  {
    tab,
    socket,
    element,
  }: Pick<ForgeSelection, "tab" | "socket" | "element">,
): RingPreviewVm | null {
  if (tab === "gems" && socket) {
    return socketPreviewVm(state, gear.instanceId, socket);
  }
  return tab === "temper" && element
    ? elementPreviewVm(state, gear, element)
    : null;
}

export function forgeVm(
  state: RunState,
  selection: ForgeSelection,
): ForgeVm {
  const { tab, slot } = selection;
  const items = tab === "enhance" ? [] : benchItems(state);
  const gear = selectedItem(items, selection);
  const bound = gear?.instanceId === selection.instanceId;
  const socket = bound ? selection.socket : null;
  const element = bound ? selection.element : null;
  const context = { inventory: state, hero: state.hero, wave: state.wave };
  return {
    gold: state.gold,
    nextStage: state.wave + 1,
    tab,
    slot,
    enhance: tab === "enhance" ? enhanceRows(state) : [],
    items: items.map((item) => itemTile(item, state)),
    item: gear ? itemDetail(gear, context) : null,
    bench: gear && tab === "gems" ? gemBench(state, gear) : null,
    temper: gear && tab === "temper" ? temperVm(state, gear) : null,
    preview: gear ? previewFor(state, gear, { tab, socket, element }) : null,
    socket,
    element,
    pending: pendingReforgeVm(state),
    leaveBlocked: state.pendingReforge
      ? "Chọn Giữ cũ hoặc Lấy mới trước khi rời Lò Rèn"
      : null,
  };
}
