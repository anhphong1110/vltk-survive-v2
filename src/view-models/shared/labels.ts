import {
  SECTS,
  SECT_SPECS,
  type SectId,
  type SkillId,
  type SkillTag,
  type SkillVariantId,
} from "../../contracts/skills.ts";
import type { ElementId } from "../../contracts/elements.ts";
import type { HostileKindId } from "../../contracts/enemies.ts";
import { zoneOfWave, type ZoneId } from "../../contracts/waves.ts";
import { ALL_BOSSES, ALL_ENEMIES } from "../../data/roster.ts";
import { HUYEN_LOI_SKILL_SPECS } from "../../data/skills/huyenLoi.ts";
import { LIET_HOA_SKILL_SPECS } from "../../data/skills/lietHoa.ts";
import type { SkillSpec } from "../../data/schema/skills.ts";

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

export function createSkillCatalog(specs: readonly SkillSpec[]) {
  const byId = new Map(specs.map((spec) => [spec.id, spec]));
  const variants = new Map(
    specs.flatMap((spec) =>
      spec.kind === "active"
        ? spec.variants.map(
            (variant) => [variant.id, { spec, variant }] as const,
          )
        : [],
    ),
  );
  return {
    spec: (skillId: SkillId) => byId.get(skillId),
    name: (skillId: SkillId): string => byId.get(skillId)?.name ?? skillId,
    variant: (variantId: SkillVariantId) => variants.get(variantId) ?? null,
  };
}

export type SkillCatalog = ReturnType<typeof createSkillCatalog>;

export const SKILL_CATALOG = createSkillCatalog([
  ...HUYEN_LOI_SKILL_SPECS,
  ...LIET_HOA_SKILL_SPECS,
]);

const SKILL_ELEMENTS: ReadonlyMap<SkillId, ElementId> = new Map(
  SECTS.flatMap((sectId) => {
    const sect = SECT_SPECS[sectId];
    return [...sect.activeSkills, ...sect.buffSkills].map(
      (skillId) => [skillId, sect.element] as const,
    );
  }),
);

const HOSTILE_NAMES: ReadonlyMap<string, string> = new Map(
  [...ALL_ENEMIES, ...ALL_BOSSES].map((spec) => [spec.id, spec.name]),
);

export function zoneName(wave: number): string {
  return ZONE_NAMES[zoneOfWave(wave)];
}

export function skillSpec(skillId: SkillId): SkillSpec | undefined {
  return SKILL_CATALOG.spec(skillId);
}

export function skillName(skillId: SkillId): string {
  return SKILL_CATALOG.name(skillId);
}

export function variantSpec(variantId: SkillVariantId) {
  return SKILL_CATALOG.variant(variantId);
}

export function skillElement(skillId: SkillId): ElementId {
  return SKILL_ELEMENTS.get(skillId)!;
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
