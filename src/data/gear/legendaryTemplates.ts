import {
  LEGENDARY_EFFECT_SLOTS,
  type LegendaryEffectId,
  type StatLine,
} from "../../contracts/index.ts";
import type { GearTemplateSpec } from "../schema.ts";
import { stat } from "./templates.ts";

const LEGENDARY_WEIGHT = 1;

function legendary(
  effectId: LegendaryEffectId,
  name: string,
  baseStats: readonly StatLine[],
  hiddenStat: StatLine,
): GearTemplateSpec {
  return {
    defId: `gear:${effectId}`,
    name,
    slot: LEGENDARY_EFFECT_SLOTS[effectId],
    rarities: ["legendary"],
    baseStats,
    hiddenStat,
    setId: null,
    tagPassive: null,
    legendaryEffectId: effectId,
    dropWeight: LEGENDARY_WEIGHT,
  };
}

export const LEGENDARY_TEMPLATE_SPECS: readonly GearTemplateSpec[] = [
  legendary(
    "canLongVan",
    "Cán Long Văn",
    [stat("damagePct", 0.22), stat("attackSpeedPct", 0.04)],
    stat("attackSpeedPct", 0.06),
  ),
  legendary(
    "doanHonDao",
    "Đoạn Hồn Đao",
    [stat("damagePct", 0.2), stat("critChance", 0.05)],
    stat("critChance", 0.06),
  ),
  legendary(
    "giapVayDong",
    "Giáp Vảy Đồng",
    [stat("maxHp", 28), stat("armor", 6)],
    stat("armor", 5),
  ),
  legendary(
    "huyetTamY",
    "Huyết Tằm Y",
    [stat("maxHp", 38)],
    stat("maxHp", 30),
  ),
  legendary(
    "muLongHac",
    "Mũ Lông Hạc",
    [stat("critChance", 0.05)],
    stat("damagePct", 0.06),
  ),
  legendary(
    "voAnhQuan",
    "Vô Ảnh Quan",
    [stat("damagePct", 0.06), stat("critChance", 0.02)],
    stat("critChance", 0.05),
  ),
  legendary(
    "ungCuoiGio",
    "Ủng Cưỡi Gió",
    [stat("moveSpeedPct", 0.06)],
    stat("attackSpeedPct", 0.06),
  ),
  legendary(
    "hanBangLy",
    "Hàn Băng Lý",
    [stat("maxHp", 18), stat("moveSpeedPct", 0.03)],
    stat("armor", 5),
  ),
  legendary(
    "ngocBoiSongNgu",
    "Ngọc Bội Song Ngư",
    [stat("damagePct", 0.08)],
    stat("maxHp", 30),
  ),
  legendary(
    "amDuongBoi",
    "Âm Dương Bội",
    [stat("damagePct", 0.06), stat("critChance", 0.02)],
    stat("damagePct", 0.06),
  ),
];
