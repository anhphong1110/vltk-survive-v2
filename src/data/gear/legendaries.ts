import {
  CAN_LONG_VAN_LIMITS,
  DOAN_HON_DAO_TRIGGER_TAGS,
  LEGENDARY_EFFECTS,
  LEGENDARY_EFFECT_SLOTS,
  UNG_CUOI_GIO_COOLDOWN_SECONDS,
  type LegendaryEffectId,
  type SkillTag,
} from "../../contracts/index.ts";
import type {
  LegendaryEffectParams,
  LegendaryEffectSpec,
  LegendaryTrigger,
} from "../schema.ts";

export type LegendarySpecOf<Id extends LegendaryEffectId> = Extract<
  LegendaryEffectSpec,
  { readonly id: Id }
>;

function effect<Id extends LegendaryEffectId>(
  id: Id,
  name: string,
  trigger: LegendaryTrigger,
  triggerTags: readonly SkillTag[],
  cooldownSeconds: number,
  mechanic: string,
  params: LegendaryEffectParams[Id],
): LegendarySpecOf<Id> {
  return {
    id,
    name,
    slot: LEGENDARY_EFFECT_SLOTS[id],
    trigger,
    triggerTags,
    cooldownSeconds,
    mechanic,
    params,
  } as LegendarySpecOf<Id>;
}

export const LEGENDARY_SPECS_BY_ID: {
  readonly [Id in LegendaryEffectId]: LegendarySpecOf<Id>;
} = {
  canLongVan: effect(
    "canLongVan",
    "Cán Long Văn",
    "skillHit",
    ["chain", "multi-hit"],
    CAN_LONG_VAN_LIMITS.cooldownSeconds,
    "Mục tiêu trúng đầu tiên nhận thêm 2 đòn, mỗi đòn 30% sát thương.",
    {
      extraHits: CAN_LONG_VAN_LIMITS.extraHits,
      damagePct: CAN_LONG_VAN_LIMITS.damagePct,
    },
  ),
  doanHonDao: effect(
    "doanHonDao",
    "Đoạn Hồn Đao",
    "crit",
    DOAN_HON_DAO_TRIGGER_TAGS,
    0,
    "Chí mạng nạp chiêu kế: +50% phá giáp và gây chảy máu.",
    {
      charges: 1,
      armorPenBonus: 0.5,
      bleedSeconds: 3,
      bleedTickSeconds: 0.5,
      bleedDamagePct: 0.6,
    },
  ),
  giapVayDong: effect(
    "giapVayDong",
    "Giáp Vảy Đồng",
    "shieldBreakOrBurst",
    [],
    8,
    "Vỡ khiên hoặc mất nhiều máu thì phát nova và hồi buff thủ.",
    {
      hpLossPct: 0.25,
      windowSeconds: 1,
      novaRadius: 110,
      novaDamagePct: 1.5,
      buffCooldownRefundPct: 0.4,
    },
  ),
  huyetTamY: effect(
    "huyetTamY",
    "Huyết Tằm Y",
    "excessLifeSteal",
    [],
    0,
    "Hút máu dư thành Khiên Huyết.",
    { lifeStealPct: 0.03, shieldMaxHpPct: 0.3, shieldSeconds: 6 },
  ),
  muLongHac: effect(
    "muLongHac",
    "Mũ Lông Hạc",
    "dashEnd",
    [],
    0,
    "Sau khi lướt, chiêu kế xa hơn và nhắm Tinh Anh hoặc Trùm.",
    { rangePct: 0.35, windowSeconds: 4 },
  ),
  voAnhQuan: effect(
    "voAnhQuan",
    "Vô Ảnh Quan",
    "standStill",
    ["strike", "zone"],
    4,
    "Đứng yên thì chiêu kế nổ phụ.",
    { stillSeconds: 1.2, damagePct: 0.6 },
  ),
  ungCuoiGio: effect(
    "ungCuoiGio",
    "Ủng Cưỡi Gió",
    "dashThroughDanger",
    [],
    UNG_CUOI_GIO_COOLDOWN_SECONDS,
    "Lướt xuyên nguy hiểm hồi lướt và tăng tốc đánh.",
    {
      graceSeconds: 0.15,
      dashCooldownRefundPct: 1,
      attackSpeedPct: 0.3,
      hasteSeconds: 2.5,
    },
  ),
  hanBangLy: effect(
    "hanBangLy",
    "Hàn Băng Lý",
    "moveAndKill",
    [],
    0,
    "Vệt chạy làm chậm, quái chết trong vệt thì nổ.",
    {
      trailRadius: 45,
      trailSeconds: 2,
      speedMultiplier: 0.65,
      burstRadius: 60,
      burstDamagePct: 0.5,
    },
  ),
  ngocBoiSongNgu: effect(
    "ngocBoiSongNgu",
    "Ngọc Bội Song Ngư",
    "buffCast",
    [],
    0,
    "Kích buff thì thi triển miễn phí chiêu ô 1 rộng hơn.",
    { radiusPct: 0.5, damagePct: 1 },
  ),
  amDuongBoi: effect(
    "amDuongBoi",
    "Âm Dương Bội",
    "alternate",
    [],
    3,
    "Luân phiên hành hoặc kiểu chiêu gây thêm sát thương.",
    {
      damagePct: 0.3,
      kimArmorPenBonus: 0.2,
      mocHealMaxHpPct: 0.01,
      thuySpeedMultiplier: 0.75,
      thuySlowSeconds: 1.5,
      hoaBurnSeconds: 2,
      hoaBurnTickSeconds: 0.5,
      hoaBurnDamagePct: 0.3,
      thoStunSeconds: 0.3,
    },
  ),
};

export type LegendarySkillScope =
  | "triggerTags"
  | "allActives"
  | "firstActiveAndBuffs"
  | "strongestActiveAndDefense"
  | "character";

export const LEGENDARY_SKILL_SCOPES: Readonly<
  Record<LegendaryEffectId, LegendarySkillScope>
> = {
  canLongVan: "triggerTags",
  doanHonDao: "triggerTags",
  giapVayDong: "strongestActiveAndDefense",
  huyetTamY: "character",
  muLongHac: "allActives",
  voAnhQuan: "triggerTags",
  ungCuoiGio: "character",
  hanBangLy: "character",
  ngocBoiSongNgu: "firstActiveAndBuffs",
  amDuongBoi: "allActives",
};

export const LEGENDARY_EFFECT_SPECS: readonly LegendaryEffectSpec[] =
  LEGENDARY_EFFECTS.map((id) => LEGENDARY_SPECS_BY_ID[id]);
