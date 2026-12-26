import {
  GEAR_SLOTS,
  type GearInstance,
  type RingBonusId,
} from "../contracts/gear.ts";
import type { RunInventory } from "../contracts/run.ts";
import { STATS, type StatId, type StatLine } from "../contracts/stats.ts";
import {
  aggregateGearBonuses,
  gearTemplate,
  gemStat,
  rareTagPassive,
  scaledBaseStats,
  setBonusEffects,
  setBonusIdsFor,
} from "../data/gear/aggregate.ts";
import { LEGENDARY_SPECS_BY_ID } from "../data/gear/legendaries.ts";
import { POTION_CATALOG } from "../data/gear/potions.ts";
import { GEAR_SET_SPECS } from "../data/gear/sets.ts";
import {
  equippedLegendaryEffects,
  ringWearing,
  slotResonanceInfo,
} from "../rules/gearInventory.ts";
import { ringDamageMultiplier } from "../rules/gearRing.ts";
import { RUN_BASE_STATS } from "../sim/run/heroStart.ts";
import { effectText, resonanceText } from "./effectText.ts";
import {
  percentText,
  SLOT_LABELS,
  STAT_LABELS,
  statRow,
  statTotal,
  type StatRowVm,
} from "./gearLabels.ts";
import { equippedItems } from "./itemVm.ts";

export type StatSourceId =
  | "base"
  | "gear"
  | "enhance"
  | "gems"
  | "set"
  | "ring"
  | "potions"
  | "legendary";

export interface StatSource {
  readonly id: StatSourceId;
  readonly label: string;
  readonly lines: readonly StatLine[];
  readonly notes: readonly string[];
}

export interface StatSourceVm {
  readonly id: StatSourceId;
  readonly label: string;
  readonly rows: readonly StatRowVm[];
  readonly notes: readonly string[];
}

export interface StatsVm {
  readonly totals: readonly StatRowVm[];
  readonly sources: readonly StatSourceVm[];
}

export const RING_BONUS_NAMES: Readonly<Record<RingBonusId, string>> = {
  tamTai: "Tam Tài",
  vienMan: "Viên Mãn",
};

function baseSource(): StatSource {
  const base = RUN_BASE_STATS;
  const values: Record<StatId, number> = {
    maxHp: base.maxHp,
    armor: base.armor,
    armorPen: base.armorPen,
    damagePct: base.damageMultiplier - 1,
    attackSpeedPct: base.attackSpeedMultiplier - 1,
    critChance: base.critChance,
    moveSpeedPct: 0,
    lifeStealPct: base.lifeSteal,
    pickupRadiusPct: 0,
  };
  return {
    id: "base",
    label: "Gốc",
    lines: STATS.map((stat) => ({ stat, value: values[stat] })),
    notes: [],
  };
}

function plainStats(item: GearInstance, inventory: RunInventory): StatLine[] {
  return scaledBaseStats(item, { ...inventory.slotEnhance, [item.slot]: 0 });
}

function gearSource(
  items: readonly GearInstance[],
  inventory: RunInventory,
): StatSource {
  return {
    id: "gear",
    label: "Trang bị",
    lines: items.flatMap((item) => [
      ...plainStats(item, inventory),
      ...(item.reforgedStat ? [item.reforgedStat] : []),
    ]),
    notes: items.flatMap((item) => {
      const passive = rareTagPassive(item);
      return passive ? [effectText(passive)] : [];
    }),
  };
}

function enhanceSource(
  items: readonly GearInstance[],
  inventory: RunInventory,
): StatSource {
  return {
    id: "enhance",
    label: "Cường hóa",
    lines: items.flatMap((item) => {
      const plain = plainStats(item, inventory);
      return scaledBaseStats(item, inventory.slotEnhance).map(
        ({ stat, value }, index) => ({
          stat,
          value: value - plain[index]!.value,
        }),
      );
    }),
    notes: GEAR_SLOTS.filter((slot) => inventory.slotEnhance[slot] > 0).map(
      (slot) => `${SLOT_LABELS[slot]} +${inventory.slotEnhance[slot]}`,
    ),
  };
}

function gemSource(items: readonly GearInstance[]): StatSource {
  return {
    id: "gems",
    label: "Ngọc",
    lines: items.flatMap((item) =>
      item.sockets.flatMap((id) => {
        const line = id === null ? undefined : gemStat(id);
        return line ? [line] : [];
      }),
    ),
    notes: [],
  };
}

function setSource(items: readonly GearInstance[]): StatSource {
  const ids = setBonusIdsFor(items);
  const effects = setBonusEffects(ids);
  return {
    id: "set",
    label: "Bộ",
    lines: effects.filter((effect) => effect.kind === "stat"),
    notes: ids.map((id) => {
      const set = GEAR_SET_SPECS.find((entry) => id.startsWith(entry.id))!;
      const pieces = id.endsWith("-4") ? 4 : 2;
      return `${set.name} ${pieces} món: ${set.bonuses[pieces].map(effectText).join(" · ")}`;
    }),
  };
}

function ringSource(
  items: readonly GearInstance[],
  inventory: RunInventory,
  otherMaxHp: number,
): StatSource {
  const ring = ringWearing(inventory);
  const resonant = GEAR_SLOTS.map((slot) => ({
    slot,
    info: slotResonanceInfo(inventory, slot),
  })).filter(({ info }) => info.active);
  const { stats, resonance } = aggregateGearBonuses({
    equipped: [],
    slotEnhance: inventory.slotEnhance,
    manualIds: [],
    relicId: null,
  });
  const notes = resonant.map(
    ({ slot, info }) =>
      `Cộng hưởng ${SLOT_LABELS[slot]}: ${resonanceText(info.bonus)}`,
  );
  if (ring.bonus !== null) {
    notes.unshift(
      `${RING_BONUS_NAMES[ring.bonus]}: +${percentText(ringDamageMultiplier(ring.bonus) - 1)} sát thương`,
    );
  }
  const lines: StatLine[] = [
    ...items.map((item) => {
      const { hiddenStat } = gearTemplate(item.defId);
      return {
        stat: hiddenStat.stat,
        value: hiddenStat.value * ring.hiddenStatScale[item.slot],
      };
    }),
    ...STATS.map((stat) => ({ stat, value: stats[stat] })),
  ];
  const flatMaxHp = otherMaxHp + sumStats(lines).maxHp;
  lines.push({ stat: "maxHp", value: flatMaxHp * resonance.maxHpPct });
  return { id: "ring", label: "Vòng & Cộng hưởng", lines, notes };
}

function potionSource(inventory: RunInventory): StatSource {
  const bought = POTION_CATALOG.filter(({ id }) => inventory.potions[id] > 0);
  return {
    id: "potions",
    label: "Đan Dược",
    lines: bought.map(({ id, bonus }) => ({
      stat: bonus.stat,
      value: bonus.value * inventory.potions[id],
    })),
    notes: bought.map(({ id, name }) => `${name} ×${inventory.potions[id]}`),
  };
}

function legendarySource(inventory: RunInventory): StatSource {
  const effects = equippedLegendaryEffects(inventory);
  const { lifeStealPct } = LEGENDARY_SPECS_BY_ID.huyetTamY.params;
  return {
    id: "legendary",
    label: "Truyền Thuyết",
    lines: effects.has("huyetTamY")
      ? [{ stat: "lifeStealPct", value: lifeStealPct }]
      : [],
    notes: [...effects].map((effectId) => {
      const { name, mechanic } = LEGENDARY_SPECS_BY_ID[effectId];
      return `${name}: ${mechanic}`;
    }),
  };
}

export function statSources(inventory: RunInventory): StatSource[] {
  const items = equippedItems(inventory);
  const beforeRing = [
    baseSource(),
    gearSource(items, inventory),
    enhanceSource(items, inventory),
    gemSource(items),
    setSource(items),
  ];
  const afterRing = [potionSource(inventory), legendarySource(inventory)];
  const { maxHp } = sumStats(
    [...beforeRing, ...afterRing].flatMap((source) => source.lines),
  );
  return [...beforeRing, ringSource(items, inventory, maxHp), ...afterRing];
}

export function sumStats(lines: readonly StatLine[]): Record<StatId, number> {
  const totals = Object.fromEntries(STATS.map((stat) => [stat, 0])) as Record<
    StatId,
    number
  >;
  for (const { stat, value } of lines) totals[stat] += value;
  return totals;
}

export function statsVm(inventory: RunInventory): StatsVm {
  const sources = statSources(inventory);
  const totals = sumStats(sources.flatMap((source) => source.lines));
  return {
    totals: STATS.map((stat) => ({
      label: STAT_LABELS[stat],
      value: statTotal(stat, totals[stat]),
    })),
    sources: sources.map(({ id, label, lines, notes }) => ({
      id,
      label,
      rows: STATS.flatMap((stat) => {
        const value = sumStats(lines)[stat];
        return Math.abs(value) > 1e-9 ? [statRow({ stat, value })] : [];
      }),
      notes,
    })),
  };
}
