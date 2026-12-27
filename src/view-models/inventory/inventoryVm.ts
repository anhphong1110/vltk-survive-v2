import { ELEMENTS, type ElementId } from "../../contracts/elements.ts";
import {
  GEAR_RARITIES,
  GEAR_SLOTS,
  type GearInstance,
  type GearRarity,
  type GearSlot,
  type RingBonusId,
  type RingState,
} from "../../contracts/gear.ts";
import type { HeroState } from "../../contracts/hero.ts";
import type { RunInventory, RunPhase } from "../../contracts/run.ts";
import { INTERMISSION_PHASES } from "../../rules/actions.ts";
import { canEquipGear, canUnequipGear } from "../../rules/equip.ts";
import {
  findGear,
  isEquipped,
  ringWearing,
  slotResonanceInfo,
} from "../../rules/gearInventory.ts";
import { previousRingSlot, ringDamageMultiplier } from "../../rules/gearRing.ts";
import {
  ELEMENT_NAMES,
  percentText,
  rarityVm,
  SLOT_LABELS,
} from "../shared/gearLabels.ts";
import { itemDetail, type GearContext, type ItemDetailVm } from "./itemVm.ts";
import { REJECTION_TEXT } from "../shared/priceVm.ts";
import {
  RING_BONUS_NAMES,
  statsVm,
  type StatsJourney,
  type StatsVm,
} from "./statsVm.ts";
import { swapPreview, type SwapVm } from "./swapVm.ts";

export * from "../shared/gearLabels.ts";
export type { LegendaryBlockVm } from "../shared/legendaryVm.ts";
export type { ItemDetailVm, ItemTileVm } from "./itemVm.ts";
export type { StatsVm, StatSourceVm } from "./statsVm.ts";
export type { SwapVm } from "./swapVm.ts";

export interface RingSlotVm {
  readonly slot: GearSlot;
  readonly slotLabel: string;
  readonly enhance: number;
  readonly resonant: boolean;
  readonly item: ItemDetailVm | null;
  readonly unequip: SwapVm | null;
  readonly unequipBlocked: string | null;
}

export interface RingEdgeVm {
  readonly from: GearSlot;
  readonly to: GearSlot;
  readonly state: RingState;
  readonly stateText: string;
  readonly label: string;
}

export interface BagEntryVm {
  readonly item: ItemDetailVm;
  readonly swap: SwapVm;
  readonly equipBlocked: string | null;
  readonly worn: ItemDetailVm | null;
}

export interface RingBadgeVm {
  readonly id: RingBonusId;
  readonly name: string;
  readonly active: boolean;
  readonly countered: boolean;
  readonly status: string;
}

export interface RingStatusVm {
  readonly openCount: number;
  readonly badges: readonly RingBadgeVm[];
}

export interface BagFilter {
  readonly slot: GearSlot | null;
  readonly element: ElementId | null;
  readonly rarity: GearRarity | null;
}

export const NO_BAG_FILTER: BagFilter = {
  slot: null,
  element: null,
  rarity: null,
};

export interface BagFilterGroupVm {
  readonly key: keyof BagFilter;
  readonly label: string;
  readonly options: readonly {
    readonly value: string;
    readonly label: string;
  }[];
}

export const BAG_FILTER_GROUPS: readonly BagFilterGroupVm[] = [
  {
    key: "slot",
    label: "Ô",
    options: GEAR_SLOTS.map((value) => ({ value, label: SLOT_LABELS[value] })),
  },
  {
    key: "element",
    label: "Hành",
    options: ELEMENTS.map((value) => ({ value, label: ELEMENT_NAMES[value] })),
  },
  {
    key: "rarity",
    label: "Bậc",
    options: GEAR_RARITIES.map((value) => ({
      value,
      label: rarityVm(value).label,
    })),
  },
];

export function filterBag(
  bag: readonly BagEntryVm[],
  { slot, element, rarity }: BagFilter,
): readonly BagEntryVm[] {
  return bag.filter(
    ({ item }) =>
      (slot === null || item.slot === slot) &&
      (element === null || item.element.id === element) &&
      (rarity === null || item.rarity.id === rarity),
  );
}

export interface InventoryVm {
  readonly gold: number;
  readonly lockReason: string | null;
  readonly forgeBlocked: string | null;
  readonly slots: readonly RingSlotVm[];
  readonly edges: readonly RingEdgeVm[];
  readonly ringSummary: string;
  readonly ringStatus: RingStatusVm;
  readonly bag: readonly BagEntryVm[];
  readonly stats: StatsVm;
}

export interface InventorySource extends GearContext {
  readonly hero: HeroState;
  readonly inventory: RunInventory;
  readonly wave: number;
  readonly phase: RunPhase;
  readonly journey?: StatsJourney;
}

const EDGE_STATE_TEXT: Readonly<Record<RingState, string>> = {
  open: "Tương sinh (Mở)",
  closed: "Đóng",
  locked: "Khóa (Phản Xung)",
};

function wornItem(
  inventory: RunInventory,
  slot: GearSlot,
): GearInstance | null {
  const id = inventory.equipped[slot];
  return id === null ? null : (findGear(inventory, id) ?? null);
}

function ringSlotView(source: InventorySource, slot: GearSlot): RingSlotVm {
  const { inventory } = source;
  const item = wornItem(inventory, slot);
  return {
    slot,
    slotLabel: SLOT_LABELS[slot],
    enhance: inventory.slotEnhance[slot],
    resonant: slotResonanceInfo(inventory, slot).active,
    item: item ? itemDetail(item, source) : null,
    unequip: null,
    unequipBlocked: null,
  };
}

function ringSlot(source: InventorySource, slot: GearSlot): RingSlotVm {
  const { inventory, phase } = source;
  const view = ringSlotView(source, slot);
  const check = canUnequipGear({ ...inventory, phase }, slot);
  return {
    ...view,
    unequip: view.item ? swapPreview(inventory, slot, null) : null,
    unequipBlocked: check.ok ? null : REJECTION_TEXT[check.reason],
  };
}

function ringEdges(inventory: RunInventory): RingEdgeVm[] {
  const ring = ringWearing(inventory);
  return GEAR_SLOTS.map((to) => {
    const from = previousRingSlot(to);
    const state = ring.slots[to];
    return {
      from,
      to,
      state,
      stateText: EDGE_STATE_TEXT[state],
      label: `${SLOT_LABELS[from]} → ${SLOT_LABELS[to]}: ${EDGE_STATE_TEXT[state]}`,
    };
  });
}

export interface RingViewVm {
  readonly slots: readonly RingSlotVm[];
  readonly edges: readonly RingEdgeVm[];
  readonly summary: string;
  readonly status: RingStatusVm;
}

export function ringView(source: InventorySource): RingViewVm {
  return {
    slots: GEAR_SLOTS.map((slot) => ringSlotView(source, slot)),
    edges: ringEdges(source.inventory),
    summary: ringSummary(source.inventory),
    status: ringStatus(source.inventory),
  };
}

export function ringStatus(inventory: RunInventory): RingStatusVm {
  const { bonus, openCount, lockedCount } = ringWearing(inventory);
  const countered = lockedCount > 0;
  const badges = (Object.keys(RING_BONUS_NAMES) as RingBonusId[]).map((id) => {
    const active = bonus === id;
    return {
      id,
      name: RING_BONUS_NAMES[id],
      active,
      countered,
      status: countered
        ? "bị Phản Xung khóa"
        : active
          ? "đang bật"
          : "chưa bật",
    };
  });
  return { openCount, badges };
}

function ringSummary(inventory: RunInventory): string {
  const { bonus, openCount, lockedCount } = ringWearing(inventory);
  const resonant = GEAR_SLOTS.filter(
    (slot) => slotResonanceInfo(inventory, slot).active,
  ).length;
  const effect =
    bonus === null
      ? "Chưa đạt Tam Tài"
      : `${RING_BONUS_NAMES[bonus]} +${percentText(ringDamageMultiplier(bonus) - 1)} sát thương`;
  return `${openCount}/5 cạnh sinh · ${lockedCount} khóa · ${effect} · ${resonant}/5 ô cộng hưởng +8`;
}

function bagEntry(source: InventorySource, item: GearInstance): BagEntryVm {
  const { inventory, phase } = source;
  const check = canEquipGear({ ...inventory, phase }, item.instanceId);
  const worn = wornItem(inventory, item.slot);
  return {
    item: itemDetail(item, source),
    swap: swapPreview(inventory, item.slot, item),
    equipBlocked: check.ok ? null : REJECTION_TEXT[check.reason],
    worn: worn ? itemDetail(worn, source) : null,
  };
}

export function inventoryVm(
  source: InventorySource & { readonly gold: number },
): InventoryVm {
  const inventory = { ...source.inventory, ...source.journey };
  const worn = { ...source, inventory };
  const { phase } = source;
  const resting = INTERMISSION_PHASES.includes(phase);
  return {
    gold: Math.floor(source.gold),
    lockReason: resting ? null : REJECTION_TEXT.wrongPhase,
    forgeBlocked: resting
      ? null
      : "Chỉ đưa vào Lò Rèn khi nghỉ giữa đợt (Tiệm hoặc Lò Rèn)",
    slots: GEAR_SLOTS.map((slot) => ringSlot(worn, slot)),
    edges: ringEdges(inventory),
    ringSummary: ringSummary(inventory),
    ringStatus: ringStatus(inventory),
    bag: inventory.gear
      .filter((item) => !isEquipped(inventory, item.instanceId))
      .map((item) => bagEntry(worn, item)),
    stats: statsVm(inventory),
  };
}
