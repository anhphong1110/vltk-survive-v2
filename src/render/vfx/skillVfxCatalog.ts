import type { SkillId, SkillVariantId } from "../../contracts/skills.ts";
import {
  buffWardRadius,
  deliveryAoeRadius,
  type SkillEffect,
  type SkillSpec,
} from "../../data/schema.ts";
import { ALL_SKILL_SPECS } from "../../data/skills/catalog.ts";
import { HUYEN_LOI_GOLD } from "./elementPalettes.ts";
import type {
  SkillVfxAnchor,
  SkillVfxPalette,
  SkillVfxSpec,
} from "./vfxTypes.ts";

export const TAN_KHI_RADIUS_SU = 90;
export const LUYEN_NGUC_SAFE_CORE_SU = 120;
export const LIEN_KET_MAX_RANGE_SU = 260;
export const SHIELD_BREAK_PULSE_SU = 110;
export const M30_SWAP_CUE_MS = 1600;

type SkillVfxStyle = Pick<
  SkillVfxSpec,
  "kind" | "layers" | "lifetimeMs" | "reducedMotionMode"
>;

const SKILL_VFX_STYLES: Readonly<Record<SkillId, SkillVfxStyle>> = {
  lienLoi: style("projectile", 2, 160),
  loiTrong: style("aoe", 2, 320),
  tranPhu: style("ground", 2, 340),
  thienTeTanLoi: style("aoe", 2, 240),
  loiKiemTran: style("projectile", 2, 200),
  lietDiaChan: style("aoe", 2, 300),
  hoTheLoiCuong: style("buff", 2, 340),
  danLoiQuyNguyen: style("buff", 2, 300),
  hoaTienLienChau: style("projectile", 2, 200),
  phiDaoHoiToan: style("projectile", 2, 260),
  viemBocTram: style("aoe", 2, 240),
  hoaVuManThien: style("ground", 3, 380),
  xichViemXung: style("aoe", 3, 300),
  phuongHoangNietBan: style("aoe", 3, 380),
  phanThanQuyet: style("buff", 2, 360),
  nhienHuyetCong: style("buff", 2, 320),
  loiTruongTran: style("aoe", 2, 260),
  thienLoiVong: style("ground", 2, 340),
  nguLoiOanhDinh: style("aoe", 2, 240),
  banThachLoiGiap: style("buff", 2, 320),
  hoaLienTram: style("aoe", 2, 240),
  chuTuocAn: style("aoe", 2, 320),
  cuuDuongLienHoa: style("projectile", 2, 260),
  duongViemHoTam: style("buff", 2, 360),
};

const PALETTE_OVERRIDES: Partial<Record<SkillId, SkillVfxPalette>> = {
  loiTruongTran: HUYEN_LOI_GOLD,
  thienLoiVong: HUYEN_LOI_GOLD,
  nguLoiOanhDinh: HUYEN_LOI_GOLD,
  banThachLoiGiap: HUYEN_LOI_GOLD,
};

function style(
  kind: SkillVfxSpec["kind"],
  layers: SkillVfxSpec["layers"],
  lifetimeMs: number,
): SkillVfxStyle {
  const moving = kind === "projectile" || kind === "buff";
  return {
    kind,
    layers,
    lifetimeMs,
    reducedMotionMode: moving ? "fadeOnly" : "staticRing",
  };
}

function hitboxRadiusSu(
  spec: SkillSpec,
  variantId: SkillVariantId | null,
): number | undefined {
  if (spec.kind === "buff") {
    const warded = spec.ward ? buffWardRadius(spec.ward) : null;
    return spec.aoeRadius ?? warded ?? undefined;
  }
  const variant = spec.variants.find((entry) => entry.id === variantId);
  const delivery = variant?.delivery ?? spec.delivery;
  switch (delivery.kind) {
    case "projectile":
    case "boomerang":
      return delivery.projectileRadius;
    case "dash":
      return delivery.halfWidth;
    default:
      return deliveryAoeRadius(delivery) ?? undefined;
  }
}

function anchorOf(spec: SkillSpec): SkillVfxAnchor {
  return spec.kind !== "buff" && spec.delivery.kind === "strike"
    ? "target"
    : "caster";
}

function createSpec(spec: SkillSpec): SkillVfxSpec {
  return {
    ...SKILL_VFX_STYLES[spec.id],
    anchor: anchorOf(spec),
    skillId: spec.id,
    element: spec.element,
    radiusSu: hitboxRadiusSu(spec, null),
    ...(PALETTE_OVERRIDES[spec.id]
      ? { palette: PALETTE_OVERRIDES[spec.id] }
      : {}),
  };
}

function novaRadius(effects: readonly SkillEffect[]): number | undefined {
  for (const effect of effects) {
    if (effect.kind === "nova") return effect.radius;
  }
  return undefined;
}

const NOVA_RADII = new Map<SkillId | SkillVariantId, number | undefined>(
  ALL_SKILL_SPECS.flatMap((spec) =>
    spec.kind === "buff"
      ? []
      : [spec, ...spec.variants].map(
          (form) => [form.id, novaRadius(form.effects)] as const,
        ),
  ),
);

export function skillNovaRadiusSu(
  skillId: SkillId,
  variantId: SkillVariantId | null,
): number | undefined {
  return NOVA_RADII.get(variantId ?? skillId);
}

export const SKILL_VFX_SPECS = Object.fromEntries(
  ALL_SKILL_SPECS.map((spec) => [spec.id, createSpec(spec)]),
) as Readonly<Record<SkillId, SkillVfxSpec>>;

const VARIANT_RADII = new Map<SkillVariantId, number | undefined>(
  ALL_SKILL_SPECS.flatMap((spec) =>
    spec.kind === "buff"
      ? []
      : spec.variants.map(
          (variant) =>
            [variant.id, hitboxRadiusSu(spec, variant.id)] as const,
        ),
  ),
);

export function skillRadiusSu(
  skillId: SkillId,
  variantId: SkillVariantId | null,
): number | undefined {
  if (variantId === null) return SKILL_VFX_SPECS[skillId].radiusSu;
  return VARIANT_RADII.get(variantId) ?? SKILL_VFX_SPECS[skillId].radiusSu;
}
