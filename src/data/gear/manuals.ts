import type {
  ManualId,
  SkillTag,
  StatId,
} from "../../contracts/index.ts";
import type {
  ContentEffect,
  RunModifier,
  SkillParam,
  TomeSpec,
} from "../schema.ts";

export function statEffect(stat: StatId, value: number): ContentEffect {
  return { kind: "stat", stat, value };
}

export function runEffect(
  modifier: RunModifier,
  value: number,
): ContentEffect {
  return { kind: "runModifier", modifier, value };
}

function damage(tag: SkillTag, damagePct: number): ContentEffect {
  return { kind: "tagDamage", tag, damagePct };
}

function param(
  tag: SkillTag,
  name: SkillParam,
  value: number,
): ContentEffect {
  return { kind: "tagParam", tag, param: name, value };
}

function tagged(
  id: ManualId,
  name: string,
  tag: SkillTag,
  effects: readonly ContentEffect[],
): TomeSpec {
  return { id, name, requiredTags: [tag], offerWeight: 1, effects };
}

function universal(
  id: ManualId,
  name: string,
  effects: readonly ContentEffect[],
): TomeSpec {
  return { id, name, requiredTags: [], offerWeight: 0.7, effects };
}

export const MANUAL_SPECS: readonly TomeSpec[] = [
  tagged("manual:lienHoanQuyet", "Liên Hoàn Quyết", "chain", [
    param("chain", "chainTargets", 2),
    damage("chain", 0.12),
  ]),
  tagged("manual:chanCoPho", "Chấn Cổ Phổ", "nova", [
    param("nova", "radiusPct", 0.15),
    damage("nova", 0.2),
  ]),
  tagged("manual:tranDoLuc", "Trận Đồ Lục", "zone", [
    param("zone", "durationPct", 0.25),
    damage("zone", 0.1),
  ]),
  tagged("manual:nhatKichPho", "Nhất Kích Phổ", "strike", [
    damage("strike", 0.22),
  ]),
  tagged("manual:kiemLuanKinh", "Kiếm Luân Kinh", "orbit", [
    param("orbit", "blades", 1),
    param("orbit", "durationPct", 0.2),
  ]),
  tagged("manual:phienThienPho", "Phiến Thiên Phổ", "cone", [
    param("cone", "rangePct", 0.2),
    damage("cone", 0.2),
  ]),
  tagged("manual:tienThuatLuc", "Tiễn Thuật Lục", "projectile", [
    param("projectile", "projectiles", 1),
    param("projectile", "pierce", 1),
  ]),
  tagged("manual:hoiPhongDao", "Hồi Phong Đao Phổ", "boomerang", [
    param("boomerang", "rangePct", 0.2),
    damage("boomerang", 0.2),
  ]),
  tagged("manual:phaGiapLuc", "Phá Giáp Lục", "pierce", [
    damage("pierce", 0.12),
    statEffect("armorPen", 0.1),
  ]),
  tagged("manual:phiYenBo", "Phi Yến Bộ", "dash", [
    param("dash", "cooldownPct", -0.15),
    runEffect("dashCooldownPct", -0.15),
  ]),
  tagged("manual:lienKichPho", "Liên Kích Phổ", "multi-hit", [
    damage("multi-hit", 0.15),
  ]),
  tagged("manual:doanTamKinh", "Đoạn Tâm Kinh", "single", [
    damage("single", 0.12),
    statEffect("critChance", 0.05),
  ]),
  tagged("manual:thienDiaTran", "Thiên Địa Trận", "aoe", [
    param("aoe", "radiusPct", 0.12),
    damage("aoe", 0.1),
  ]),
  tagged("manual:nguHanhChanGiai", "Ngũ Hành Chân Giải", "element", [
    damage("element", 0.12),
  ]),
  universal("manual:quyTucCong", "Quy Tức Công", [
    statEffect("maxHp", 60),
    runEffect("waveHealPct", 0.1),
  ]),
  universal("manual:thietBoSam", "Thiết Bố Sam", [
    statEffect("armor", 10),
    runEffect("buffCooldownPct", -0.12),
  ]),
];
