import type { ElementId } from "../../contracts/elements.ts";
import type { GearRarity, GearSlot } from "../../contracts/gear.ts";
import type { StatId, StatLine } from "../../contracts/stats.ts";

export type RarityShape = "dot" | "twinDots" | "star" | "seal";

export interface RarityVm {
  readonly id: GearRarity;
  readonly label: string;
  readonly tag: string;
  readonly frame: string;
  readonly inner: string | null;
  readonly shape: RarityShape;
}

export interface ElementVm {
  readonly id: ElementId;
  readonly name: string;
}

export interface StatRowVm {
  readonly label: string;
  readonly value: string;
}

const RARITY_TEXT: Readonly<
  Record<GearRarity, { label: string; shape: RarityShape }>
> = {
  common: { label: "Thường", shape: "dot" },
  uncommon: { label: "Quý", shape: "twinDots" },
  rare: { label: "Hiếm", shape: "star" },
  legendary: { label: "Truyền Thuyết", shape: "seal" },
};

export const SLOT_LABELS: Readonly<Record<GearSlot, string>> = {
  weapon: "Vũ khí",
  robe: "Áo",
  hat: "Mũ",
  boots: "Ủng",
  charm: "Bội",
};

export const ELEMENT_NAMES: Readonly<Record<ElementId, string>> = {
  kim: "Kim",
  moc: "Mộc",
  thuy: "Thủy",
  hoa: "Hỏa",
  tho: "Thổ",
};

export const STAT_LABELS: Readonly<Record<StatId, string>> = {
  maxHp: "Máu tối đa",
  armor: "Giáp",
  armorPen: "Phá giáp",
  damagePct: "Sát thương",
  attackSpeedPct: "Tốc đánh",
  critChance: "Tỷ lệ chí mạng",
  moveSpeedPct: "Tốc chạy",
  lifeStealPct: "Hút máu",
  pickupRadiusPct: "Tầm nhặt",
};

const FLAT_STATS: ReadonlySet<StatId> = new Set(["maxHp", "armor"]);

const RARITY_TOKENS: Readonly<
  Record<GearRarity, { frame: string; inner: string | null }>
> = {
  common: { frame: "var(--rarity-common)", inner: null },
  uncommon: { frame: "var(--rarity-uncommon)", inner: null },
  rare: { frame: "var(--legend)", inner: null },
  legendary: { frame: "var(--legend)", inner: "var(--legend-accent)" },
};

export function rarityVm(rarity: GearRarity): RarityVm {
  const { label, shape } = RARITY_TEXT[rarity];
  const { frame, inner } = RARITY_TOKENS[rarity];
  return {
    id: rarity,
    label,
    tag: `[${label.toLocaleUpperCase("vi")}]`,
    frame,
    inner,
    shape,
  };
}

export function elementVm(id: ElementId): ElementVm {
  return { id, name: ELEMENT_NAMES[id] };
}

export function percentText(value: number): string {
  return `${Math.round(value * 1000) / 10}%`;
}

export function statValue(stat: StatId, value: number): string {
  const sign = value < 0 ? "−" : "+";
  const size = Math.abs(value);
  return FLAT_STATS.has(stat)
    ? `${sign}${Math.round(size * 10) / 10}`
    : `${sign}${percentText(size)}`;
}

export function statTotal(stat: StatId, value: number): string {
  return FLAT_STATS.has(stat)
    ? String(Math.round(value * 10) / 10)
    : percentText(value);
}

export function statRow({ stat, value }: StatLine): StatRowVm {
  return { label: STAT_LABELS[stat], value: statValue(stat, value) };
}

export function statText(line: StatLine): string {
  const { label, value } = statRow(line);
  return `${value} ${label}`;
}
