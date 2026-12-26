import {
  GEAR_SLOTS,
  MAX_ENHANCE_LEVEL,
  type GearInstance,
  type GearSlot,
  type RingBonusId,
} from "../contracts/gear.ts";
import type { CommandRejection } from "../contracts/commands.ts";
import type { RunInventory } from "../contracts/run.ts";
import { STATS } from "../contracts/stats.ts";
import { gearTemplate, setBonusIdsFor } from "../data/gear/aggregate.ts";
import { LEGENDARY_SPECS_BY_ID } from "../data/gear/legendaries.ts";
import { GEAR_SET_SPECS } from "../data/gear/sets.ts";
import { duplicateLegendarySlot } from "../rules/equip.ts";
import {
  equippedLegendaryEffects,
  findGear,
  legendaryEffectOf,
  ringWearing,
} from "../rules/gearInventory.ts";
import { previousRingSlot } from "../rules/gearRing.ts";
import {
  elementVm,
  SLOT_LABELS,
  STAT_LABELS,
  statTotal,
} from "./gearLabels.ts";
import { equippedItems } from "./itemVm.ts";
import { RING_BONUS_NAMES, statSources, sumStats } from "./statsVm.ts";

export interface StatChangeVm {
  readonly label: string;
  readonly from: string;
  readonly to: string;
}

export interface SwapVm {
  readonly slot: GearSlot;
  readonly slotLabel: string;
  readonly kept: string;
  readonly warnings: readonly string[];
  readonly changes: readonly StatChangeVm[];
}

const BONUS_RANK: Readonly<Record<RingBonusId, number>> = {
  tamTai: 1,
  vienMan: 2,
};

export const REJECTION_TEXT: Partial<Record<CommandRejection, string>> = {
  wrongPhase: "Chỉ đổi trang bị khi nghỉ giữa đợt",
  legendaryAlreadyEquipped:
    "Đang mặc một bản cùng hiệu ứng Truyền Thuyết ở ô khác",
  invalidTarget: "Không thể đổi món này",
};

function wearing(
  inventory: RunInventory,
  slot: GearSlot,
  next: GearInstance | null,
): RunInventory {
  return {
    ...inventory,
    equipped: { ...inventory.equipped, [slot]: next?.instanceId ?? null },
  };
}

function legendaryWarnings(
  before: RunInventory,
  after: RunInventory,
  slot: GearSlot,
  next: GearInstance | null,
): string[] {
  const kept = equippedLegendaryEffects(after);
  const warnings = [...equippedLegendaryEffects(before)]
    .filter((effect) => !kept.has(effect))
    .map(
      (effect) =>
        `Mất hiệu ứng Truyền Thuyết ${LEGENDARY_SPECS_BY_ID[effect].name}`,
    );
  if (next === null) return warnings;
  const effect = legendaryEffectOf(next.defId);
  if (effect === null) return warnings;
  const replacedId = before.equipped[slot];
  const replaced =
    replacedId === null ? undefined : findGear(before, replacedId);
  const clash = duplicateLegendarySlot(before, next);
  if (
    clash !== null ||
    (replaced && legendaryEffectOf(replaced.defId) === effect)
  ) {
    warnings.push(
      `Trùng hiệu ứng ${LEGENDARY_SPECS_BY_ID[effect].name}: chỉ một bản có tác dụng`,
    );
  }
  return warnings;
}

function setWarnings(before: RunInventory, after: RunInventory): string[] {
  const kept = setBonusIdsFor(equippedItems(after));
  return setBonusIdsFor(equippedItems(before))
    .filter((id) => !kept.includes(id))
    .map((id) => {
      const set = GEAR_SET_SPECS.find((entry) => id.startsWith(entry.id))!;
      return `Mất mốc bộ ${set.name} ${id.split("-")[1]} món`;
    });
}

function ringWarnings(before: RunInventory, after: RunInventory): string[] {
  const current = ringWearing(before);
  const next = ringWearing(after);
  const warnings: string[] = [];
  for (const slot of GEAR_SLOTS) {
    const edge = `${SLOT_LABELS[previousRingSlot(slot)]} → ${SLOT_LABELS[slot]}`;
    if (current.slots[slot] === "open" && next.slots[slot] !== "open") {
      warnings.push(`Đứt cạnh tương sinh ${edge}`);
    }
    if (current.slots[slot] !== "locked" && next.slots[slot] === "locked") {
      warnings.push(`Khóa Phản Xung ${edge}`);
    }
  }
  const lost =
    current.bonus !== null &&
    (next.bonus === null || BONUS_RANK[next.bonus] < BONUS_RANK[current.bonus]);
  if (lost) {
    warnings.push(`Mất cộng hưởng vòng ${RING_BONUS_NAMES[current.bonus!]}`);
  }
  return warnings;
}

function weaponElement(inventory: RunInventory): string {
  const id = inventory.equipped.weapon;
  const weapon = id === null ? undefined : findGear(inventory, id);
  return weapon ? elementVm(weapon.element).name : "Không";
}

function statChanges(
  before: RunInventory,
  after: RunInventory,
): StatChangeVm[] {
  const totals = (inventory: RunInventory) =>
    sumStats(statSources(inventory).flatMap((source) => source.lines));
  const from = totals(before);
  const to = totals(after);
  const changes = STATS.filter(
    (stat) => Math.abs(to[stat] - from[stat]) > 1e-9,
  ).map((stat) => ({
    label: STAT_LABELS[stat],
    from: statTotal(stat, from[stat]),
    to: statTotal(stat, to[stat]),
  }));
  const elements = [weaponElement(before), weaponElement(after)] as const;
  if (elements[0] !== elements[1]) {
    changes.push({
      label: "Hành vũ khí",
      from: elements[0],
      to: elements[1],
    });
  }
  return changes;
}

function lostNames(before: RunInventory, after: RunInventory): string[] {
  const remaining = equippedItems(after);
  return equippedItems(before)
    .filter((item) => !remaining.includes(item))
    .map((item) => gearTemplate(item.defId).name);
}

export function swapPreview(
  inventory: RunInventory,
  slot: GearSlot,
  next: GearInstance | null,
): SwapVm {
  const after = wearing(inventory, slot, next);
  const level = inventory.slotEnhance[slot];
  const resonance =
    level === MAX_ENHANCE_LEVEL
      ? ` · Cộng hưởng +${MAX_ENHANCE_LEVEL} giữ theo ô`
      : "";
  const replaced = lostNames(inventory, after);
  return {
    slot,
    slotLabel: SLOT_LABELS[slot],
    kept: `+${level} thuộc ô, được giữ${resonance}${replaced.length ? ` · Thay ${replaced.join(", ")}` : ""}`,
    warnings: [
      ...legendaryWarnings(inventory, after, slot, next),
      ...setWarnings(inventory, after),
      ...ringWarnings(inventory, after),
    ],
    changes: statChanges(inventory, after),
  };
}
