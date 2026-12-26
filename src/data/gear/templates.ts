import type {
  GearDefId,
  GearRarity,
  GearSetId,
  GearSlot,
  SkillTag,
  StatId,
  StatLine,
} from "../../contracts/index.ts";
import type { GearTemplateSpec } from "../schema.ts";

const COMMON_TO_RARE: readonly GearRarity[] = ["common", "uncommon", "rare"];
const UNCOMMON_TO_RARE: readonly GearRarity[] = ["uncommon", "rare"];
const REGULAR_WEIGHT = 10;
const SET_PIECE_WEIGHT = 5;
const TAG_PASSIVE_PCT = 0.12;

export function stat(id: StatId, value: number): StatLine {
  return { stat: id, value };
}

interface TemplateRow {
  readonly defId: GearDefId;
  readonly name: string;
  readonly slot: GearSlot;
  readonly baseStats: readonly StatLine[];
  readonly hiddenStat: StatLine;
  readonly tag: SkillTag;
  readonly tagPct?: number;
}

function template(row: TemplateRow, setId: GearSetId | null): GearTemplateSpec {
  const isSetPiece = setId !== null;
  return {
    defId: row.defId,
    name: row.name,
    slot: row.slot,
    rarities: isSetPiece ? UNCOMMON_TO_RARE : COMMON_TO_RARE,
    baseStats: row.baseStats,
    hiddenStat: row.hiddenStat,
    setId,
    tagPassive: { tag: row.tag, effectPct: row.tagPct ?? TAG_PASSIVE_PCT },
    legendaryEffectId: null,
    dropWeight: isSetPiece ? SET_PIECE_WEIGHT : REGULAR_WEIGHT,
  };
}

const regular = (row: TemplateRow) => template(row, null);
const thienLoi = (row: TemplateRow) => template(row, "thienLoi");
const huyenVu = (row: TemplateRow) => template(row, "huyenVu");

export const REGULAR_TEMPLATE_SPECS: readonly GearTemplateSpec[] = [
  regular({
    defId: "gear:thietKiem",
    name: "Thiết Kiếm",
    slot: "weapon",
    baseStats: [stat("damagePct", 0.24)],
    hiddenStat: stat("critChance", 0.05),
    tag: "single",
  }),
  regular({
    defId: "gear:trucThuong",
    name: "Trúc Thương",
    slot: "weapon",
    baseStats: [stat("damagePct", 0.16), stat("attackSpeedPct", 0.08)],
    hiddenStat: stat("armorPen", 0.08),
    tag: "aoe",
  }),
  regular({
    defId: "gear:voBao",
    name: "Võ Bào",
    slot: "robe",
    baseStats: [stat("maxHp", 40)],
    hiddenStat: stat("maxHp", 25),
    tag: "zone",
  }),
  regular({
    defId: "gear:giapMay",
    name: "Giáp Mây",
    slot: "robe",
    baseStats: [stat("maxHp", 25), stat("armor", 5)],
    hiddenStat: stat("armor", 4),
    tag: "strike",
  }),
  regular({
    defId: "gear:nonLa",
    name: "Nón Lá",
    slot: "hat",
    baseStats: [stat("critChance", 0.05)],
    hiddenStat: stat("damagePct", 0.05),
    tag: "projectile",
  }),
  regular({
    defId: "gear:khanVan",
    name: "Khăn Vấn",
    slot: "hat",
    baseStats: [stat("maxHp", 20), stat("attackSpeedPct", 0.04)],
    hiddenStat: stat("attackSpeedPct", 0.05),
    tag: "multi-hit",
  }),
  regular({
    defId: "gear:haiCo",
    name: "Hài Cỏ",
    slot: "boots",
    baseStats: [stat("moveSpeedPct", 0.06)],
    hiddenStat: stat("attackSpeedPct", 0.05),
    tag: "dash",
  }),
  regular({
    defId: "gear:giayDaTrau",
    name: "Giày Da Trâu",
    slot: "boots",
    baseStats: [stat("maxHp", 15), stat("armor", 3)],
    hiddenStat: stat("maxHp", 20),
    tag: "orbit",
  }),
  regular({
    defId: "gear:ngocBoi",
    name: "Ngọc Bội",
    slot: "charm",
    baseStats: [stat("damagePct", 0.09)],
    hiddenStat: stat("critChance", 0.04),
    tag: "element",
    tagPct: 0.08,
  }),
  regular({
    defId: "gear:tuiThom",
    name: "Túi Thơm",
    slot: "charm",
    baseStats: [stat("attackSpeedPct", 0.06), stat("pickupRadiusPct", 0.15)],
    hiddenStat: stat("lifeStealPct", 0.01),
    tag: "nova",
  }),
];

export const SET_TEMPLATE_SPECS: readonly GearTemplateSpec[] = [
  thienLoi({
    defId: "gear:thienLoiChuy",
    name: "Thiên Lôi Chùy",
    slot: "weapon",
    baseStats: [stat("damagePct", 0.2), stat("critChance", 0.02)],
    hiddenStat: stat("damagePct", 0.06),
    tag: "chain",
  }),
  thienLoi({
    defId: "gear:thienLoiQuan",
    name: "Thiên Lôi Quan",
    slot: "hat",
    baseStats: [stat("critChance", 0.04), stat("damagePct", 0.03)],
    hiddenStat: stat("critChance", 0.04),
    tag: "zone",
  }),
  thienLoi({
    defId: "gear:thienLoiNgoa",
    name: "Thiên Lôi Ngoa",
    slot: "boots",
    baseStats: [stat("attackSpeedPct", 0.05), stat("moveSpeedPct", 0.03)],
    hiddenStat: stat("attackSpeedPct", 0.05),
    tag: "pierce",
  }),
  thienLoi({
    defId: "gear:thienLoiPhu",
    name: "Thiên Lôi Phù",
    slot: "charm",
    baseStats: [stat("damagePct", 0.08)],
    hiddenStat: stat("armorPen", 0.08),
    tag: "chain",
  }),
  huyenVu({
    defId: "gear:huyenVuGiap",
    name: "Huyền Vũ Giáp",
    slot: "robe",
    baseStats: [stat("maxHp", 30), stat("armor", 5)],
    hiddenStat: stat("maxHp", 30),
    tag: "nova",
  }),
  huyenVu({
    defId: "gear:huyenVuKhoi",
    name: "Huyền Vũ Khôi",
    slot: "hat",
    baseStats: [stat("maxHp", 20), stat("armor", 3)],
    hiddenStat: stat("armor", 4),
    tag: "cone",
  }),
  huyenVu({
    defId: "gear:huyenVuNgoa",
    name: "Huyền Vũ Ngoa",
    slot: "boots",
    baseStats: [stat("armor", 4), stat("moveSpeedPct", 0.03)],
    hiddenStat: stat("maxHp", 20),
    tag: "orbit",
  }),
  huyenVu({
    defId: "gear:huyenVuAn",
    name: "Huyền Vũ Ấn",
    slot: "charm",
    baseStats: [stat("maxHp", 20), stat("damagePct", 0.05)],
    hiddenStat: stat("armor", 4),
    tag: "strike",
  }),
];
