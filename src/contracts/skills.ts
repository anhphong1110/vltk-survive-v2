import type { ElementId } from "./elements.ts";

export const SECTS = ["huyenLoi", "lietHoa"] as const;
export type SectId = (typeof SECTS)[number];

const HUYEN_LOI_TREE_ACTIVES = [
  "loiTruongTran",
  "thienLoiVong",
  "nguLoiOanhDinh",
] as const;
const LIET_HOA_TREE_ACTIVES = [
  "hoaLienTram",
  "chuTuocAn",
  "cuuDuongLienHoa",
] as const;
const HUYEN_LOI_TREE_BUFFS = ["banThachLoiGiap"] as const;
const LIET_HOA_TREE_BUFFS = ["duongViemHoTam"] as const;

export const HUYEN_LOI_ACTIVE_SKILLS = [
  "lienLoi",
  "loiTrong",
  "tranPhu",
  "thienTeTanLoi",
  "loiKiemTran",
  "lietDiaChan",
  ...HUYEN_LOI_TREE_ACTIVES,
] as const;
export const LIET_HOA_ACTIVE_SKILLS = [
  "hoaTienLienChau",
  "phiDaoHoiToan",
  "viemBocTram",
  "hoaVuManThien",
  "xichViemXung",
  "phuongHoangNietBan",
  ...LIET_HOA_TREE_ACTIVES,
] as const;
export const HUYEN_LOI_BUFF_SKILLS = [
  "hoTheLoiCuong",
  "danLoiQuyNguyen",
  ...HUYEN_LOI_TREE_BUFFS,
] as const;
export const LIET_HOA_BUFF_SKILLS = [
  "phanThanQuyet",
  "nhienHuyetCong",
  ...LIET_HOA_TREE_BUFFS,
] as const;

export type ActiveSkillId =
  | (typeof HUYEN_LOI_ACTIVE_SKILLS)[number]
  | (typeof LIET_HOA_ACTIVE_SKILLS)[number];
export type BuffSkillId =
  | (typeof HUYEN_LOI_BUFF_SKILLS)[number]
  | (typeof LIET_HOA_BUFF_SKILLS)[number];
export type SkillId = ActiveSkillId | BuffSkillId;

export const ACTIVE_SKILL_ORDER: readonly ActiveSkillId[] = [
  ...HUYEN_LOI_ACTIVE_SKILLS,
  ...LIET_HOA_ACTIVE_SKILLS,
];

export const TREE_ONLY_SKILLS: readonly SkillId[] = [
  ...HUYEN_LOI_TREE_ACTIVES,
  ...HUYEN_LOI_TREE_BUFFS,
  ...LIET_HOA_TREE_ACTIVES,
  ...LIET_HOA_TREE_BUFFS,
];

export interface SectSpec {
  readonly element: ElementId;
  readonly unlockedByBossWave: number | null;
  readonly activeSkills: readonly ActiveSkillId[];
  readonly buffSkills: readonly BuffSkillId[];
}

export const SECT_SPECS: Readonly<Record<SectId, SectSpec>> = {
  huyenLoi: {
    element: "tho",
    unlockedByBossWave: null,
    activeSkills: HUYEN_LOI_ACTIVE_SKILLS,
    buffSkills: HUYEN_LOI_BUFF_SKILLS,
  },
  lietHoa: {
    element: "hoa",
    unlockedByBossWave: 5,
    activeSkills: LIET_HOA_ACTIVE_SKILLS,
    buffSkills: LIET_HOA_BUFF_SKILLS,
  },
};

export const SKILL_BRANCH_IDS = ["docTon", "thienQuan", "hoPhap"] as const;
export type SkillBranchId = (typeof SKILL_BRANCH_IDS)[number];
export type SkillTier = 1 | 2 | 3 | 4;
export const SKILL_TIER_UNLOCK_POINTS: Readonly<Record<SkillTier, number>> = {
  1: 0,
  2: 3,
  3: 6,
  4: 10,
};

export interface SkillTreeNodeSpec {
  readonly skillId: SkillId;
  readonly branch: SkillBranchId;
  readonly tier: SkillTier;
  readonly kind: "active" | "buff";
}

export const SKILL_VARIANT_KEYS = ["a", "b"] as const;
export type SkillVariantKey = (typeof SKILL_VARIANT_KEYS)[number];
export type SkillVariantId = `${ActiveSkillId}-${SkillVariantKey}`;

export function skillVariantId(
  skillId: ActiveSkillId,
  key: SkillVariantKey,
): SkillVariantId {
  return `${skillId}-${key}`;
}

export const SKILL_TAGS = [
  "chain",
  "multi-hit",
  "aoe",
  "single",
  "strike",
  "projectile",
  "boomerang",
  "zone",
  "orbit",
  "pierce",
  "dash",
  "cone",
  "nova",
  "element",
] as const;
export type SkillTag = (typeof SKILL_TAGS)[number];

export const SKILL_PHASES = ["windup", "active", "recovery"] as const;
export type SkillPhase = (typeof SKILL_PHASES)[number];

export type SkillPhaseDurations = Readonly<Record<SkillPhase, number>>;

export const MAX_ACTIVE_SKILL_SLOTS = 4;
export const MAX_BUFF_SKILL_SLOTS = 2;
export const MAX_SKILL_LEVEL = 6;
export const SKILL_VARIANT_LEVEL = 4;

export type SkillLevel = 1 | 2 | 3 | 4 | 5 | 6;

export interface LearnedActiveSkill {
  readonly skillId: ActiveSkillId;
  readonly level: SkillLevel;
  readonly variantId: SkillVariantId | null;
}

export interface LearnedBuffSkill {
  readonly skillId: BuffSkillId;
  readonly level: SkillLevel;
}
