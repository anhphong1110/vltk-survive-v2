import {
  GEAR_SLOTS,
  MAX_ENHANCE_LEVEL,
  SET_BONUS_PIECES,
  type GearInstance,
  type GearSlot,
} from "../contracts/gear.ts";
import type { HeroState } from "../contracts/hero.ts";
import type { RunInventory } from "../contracts/run.ts";
import { zoneOfWave } from "../contracts/waves.ts";
import {
  gearTemplate,
  gemStat,
  scaledBaseStats,
} from "../data/gear/aggregate.ts";
import { GEM_SPECS } from "../data/gear/gems.ts";
import { GEAR_SET_SPECS } from "../data/gear/sets.ts";
import {
  isEquipped,
  ringWearing,
  slotResonanceInfo,
} from "../rules/gearInventory.ts";
import { previousRingSlot, nextRingSlot } from "../rules/gearRing.ts";
import { socketLockInfo } from "../rules/forgeSockets.ts";
import { gearResaleValue } from "../rules/shop.ts";
import {
  elementVm,
  percentText,
  rarityVm,
  SLOT_LABELS,
  statRow,
  statText,
  type ElementVm,
  type RarityVm,
  type StatRowVm,
} from "./gearLabels.ts";
import { legendaryBlock, type LegendaryBlockVm } from "./legendaryVm.ts";
import { effectText, resonanceText } from "./effectText.ts";

export interface ItemTileVm {
  readonly instanceId: number;
  readonly name: string;
  readonly slot: GearSlot;
  readonly slotLabel: string;
  readonly rarity: RarityVm;
  readonly element: ElementVm;
  readonly enhance: number;
  readonly equipped: boolean;
}

export interface SetMilestoneVm {
  readonly pieces: number;
  readonly active: boolean;
  readonly text: string;
}

export interface SetStatusVm {
  readonly name: string;
  readonly count: number;
  readonly total: number;
  readonly milestones: readonly SetMilestoneVm[];
}

export interface ItemDetailVm extends ItemTileVm {
  readonly stats: readonly StatRowVm[];
  readonly enhanceStats: readonly StatRowVm[];
  readonly resonance: string | null;
  readonly hidden: { readonly text: string; readonly status: string };
  readonly sockets: readonly (string | null)[];
  readonly socketLock: string | null;
  readonly reforge: string | null;
  readonly passive: string | null;
  readonly set: SetStatusVm | null;
  readonly legendary: LegendaryBlockVm | null;
  readonly duplicate: string | null;
  readonly resale: number;
}

export interface GearContext {
  readonly inventory: RunInventory;
  readonly hero: HeroState;
  readonly wave: number;
}

export function itemTile(
  item: GearInstance,
  inventory: RunInventory,
): ItemTileVm {
  return {
    instanceId: item.instanceId,
    name: gearTemplate(item.defId).name,
    slot: item.slot,
    slotLabel: SLOT_LABELS[item.slot],
    rarity: rarityVm(item.rarity),
    element: elementVm(item.element),
    enhance: inventory.slotEnhance[item.slot],
    equipped: isEquipped(inventory, item.instanceId),
  };
}

export function equippedItems(inventory: RunInventory): GearInstance[] {
  return GEAR_SLOTS.flatMap((slot) =>
    inventory.gear.filter(
      (item) => item.instanceId === inventory.equipped[slot],
    ),
  );
}

function statSplit(item: GearInstance, inventory: RunInventory) {
  const plain = scaledBaseStats(item, {
    ...inventory.slotEnhance,
    [item.slot]: 0,
  });
  const boosted = scaledBaseStats(item, inventory.slotEnhance);
  return {
    stats: plain.map(statRow),
    enhanceStats: boosted
      .map(({ stat, value }, index) => ({
        stat,
        value: value - plain[index]!.value,
      }))
      .filter(({ value }) => value > 0)
      .map(statRow),
  };
}

function hiddenStatus(item: GearInstance, inventory: RunInventory) {
  const { hiddenStat } = gearTemplate(item.defId);
  const worn = isEquipped(inventory, item.instanceId);
  const ring = ringWearing(inventory, item);
  const scale = ring.hiddenStatScale[item.slot];
  const causing =
    scale === 0 ? previousRingSlot(item.slot) : nextRingSlot(item.slot);
  const state =
    scale === 1
      ? "Đang bật"
      : `${scale === 0 ? "Đang tắt" : `Còn ${percentText(scale)}`} (do ô ${SLOT_LABELS[causing]})`;
  return {
    text: statText(hiddenStat),
    status: worn ? state : `Nếu mặc: ${state}`,
  };
}

function setStatus(
  item: GearInstance,
  inventory: RunInventory,
): SetStatusVm | null {
  const { setId } = gearTemplate(item.defId);
  const set = GEAR_SET_SPECS.find((entry) => entry.id === setId);
  if (set === undefined) return null;
  const count = equippedItems(inventory).filter(
    (worn) => gearTemplate(worn.defId).setId === setId,
  ).length;
  return {
    name: set.name,
    count,
    total: set.pieces.length,
    milestones: SET_BONUS_PIECES.map((pieces) => ({
      pieces,
      active: count >= pieces,
      text: set.bonuses[pieces].map(effectText).join(" · "),
    })),
  };
}

function socketTexts(item: GearInstance): (string | null)[] {
  return item.sockets.map((id) => {
    if (id === null) return null;
    const gem = GEM_SPECS.find((spec) => id.startsWith(`${spec.element}-`));
    const line = gemStat(id);
    return `${gem?.name ?? id} (bậc ${id.split("-")[1]})${line ? `: ${statText(line)}` : ""}`;
  });
}

function socketLockText(item: GearInstance, wave: number): string | null {
  const { lockedSockets, maxSockets, reason } = socketLockInfo(
    item,
    zoneOfWave(Math.max(1, wave)),
  );
  if (reason === null) return null;
  const why =
    reason === "rarityLimit"
      ? `bậc ${rarityVm(item.rarity).label} không mở thêm ô`
      : "số ô cố định khi rơi";
  return `Khóa ${lockedSockets}/${maxSockets} lỗ: ${why}`;
}

function passiveText(item: GearInstance): string | null {
  const { tagPassive } = gearTemplate(item.defId);
  if (item.rarity !== "rare" || tagPassive === null) return null;
  return effectText({
    kind: "tagDamage",
    tag: tagPassive.tag,
    damagePct: tagPassive.effectPct,
  });
}

function duplicateText(
  item: GearInstance,
  inventory: RunInventory,
): string | null {
  const { legendaryEffectId } = gearTemplate(item.defId);
  if (legendaryEffectId === null) return null;
  const copies = inventory.gear.filter(
    (other) =>
      gearTemplate(other.defId).legendaryEffectId === legendaryEffectId,
  );
  return copies.length > 1 ? "Trùng hiệu ứng: chỉ một bản có tác dụng" : null;
}

export function itemDetail(
  item: GearInstance,
  { inventory, hero, wave }: GearContext,
): ItemDetailVm {
  const { legendaryEffectId } = gearTemplate(item.defId);
  const resonance = slotResonanceInfo(inventory, item.slot);
  return {
    ...itemTile(item, inventory),
    ...statSplit(item, inventory),
    resonance: resonance.active
      ? `Cộng hưởng +${MAX_ENHANCE_LEVEL} của ô: ${resonanceText(resonance.bonus)}`
      : null,
    hidden: hiddenStatus(item, inventory),
    sockets: socketTexts(item),
    socketLock: socketLockText(item, wave),
    reforge: item.reforgedStat ? statText(item.reforgedStat) : null,
    passive: passiveText(item),
    set: setStatus(item, inventory),
    legendary:
      legendaryEffectId === null
        ? null
        : legendaryBlock(legendaryEffectId, hero),
    duplicate: duplicateText(item, inventory),
    resale: gearResaleValue(item),
  };
}
