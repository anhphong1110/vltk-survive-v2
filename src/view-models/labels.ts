import type { SectId, SkillId, SkillTag } from "../contracts/skills.ts";
import type { SkillVariantId } from "../contracts/skills.ts";
import type { HostileKindId } from "../contracts/enemies.ts";
import { zoneOfWave, type ZoneId } from "../contracts/waves.ts";
import { B12_BOSSES } from "../data/bosses/b12.ts";
import { ZONE12_ENEMIES } from "../data/enemies/zone12.ts";
import { HUYEN_LOI_SKILL_SPECS } from "../data/skills/huyenLoi.ts";
import type { SkillSpec } from "../data/schema/skills.ts";

export const SECT_NAMES: Readonly<Record<SectId, string>> = {
  huyenLoi: "Huyền Lôi Tông",
  lietHoa: "Liệt Hỏa Đường",
};

const ZONE_NAMES: Readonly<Record<ZoneId, string>> = {
  1: "Trúc Lâm Hắc Phong",
  2: "Cổ Trấn Đèn Đỏ",
  3: "Tuyết Sơn Hàn Cốc",
  4: "Ma Điện Vô Diện",
};

export const TAG_NAMES: Readonly<Record<SkillTag, string>> = {
  chain: "Dây chuyền",
  "multi-hit": "Đa đòn",
  aoe: "Diện rộng",
  single: "Đơn mục tiêu",
  strike: "Giáng đòn",
  projectile: "Đạn",
  boomerang: "Hồi toàn",
  zone: "Vùng",
  orbit: "Hộ thân",
  pierce: "Xuyên",
  dash: "Lướt",
  cone: "Hình nón",
  nova: "Bùng nổ",
  element: "Nguyên tố",
};

const SKILL_SPECS: ReadonlyMap<SkillId, SkillSpec> = new Map(
  HUYEN_LOI_SKILL_SPECS.map((spec) => [spec.id, spec]),
);

const HOSTILE_NAMES: ReadonlyMap<string, string> = new Map(
  [...ZONE12_ENEMIES, ...B12_BOSSES].map((spec) => [spec.id, spec.name]),
);

export function zoneName(wave: number): string {
  return ZONE_NAMES[zoneOfWave(wave)];
}

export function skillSpec(skillId: SkillId): SkillSpec | undefined {
  return SKILL_SPECS.get(skillId);
}

export function skillName(skillId: SkillId): string {
  return SKILL_SPECS.get(skillId)?.name ?? skillId;
}

export function variantSpec(variantId: SkillVariantId) {
  for (const spec of SKILL_SPECS.values()) {
    if (spec.kind !== "active") continue;
    const variant = spec.variants.find((entry) => entry.id === variantId);
    if (variant !== undefined) return { spec, variant };
  }
  return null;
}

export function variantLetter(variantId: SkillVariantId): "A" | "B" {
  return variantId.endsWith("-a") ? "A" : "B";
}

export function skillGlyph(name: string): string {
  const words = name.split(" ");
  return words
    .slice(0, 2)
    .map((word) => word.charAt(0))
    .join("")
    .toUpperCase();
}

export function hostileName(kindId: HostileKindId): string {
  return HOSTILE_NAMES.get(kindId) ?? kindId;
}
