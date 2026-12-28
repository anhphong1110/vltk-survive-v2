import {
  SECT_SPECS,
  SKILL_BRANCH_IDS,
  type SectId,
  type SkillBranchId,
  type SkillId,
  type SkillTier,
  type SkillTreeNodeSpec,
} from "../../contracts/skills.ts";

type BranchColumn = readonly [SkillId, SkillId, SkillId, SkillId];

function sectTree(
  sectId: SectId,
  columns: Readonly<Record<SkillBranchId, BranchColumn>>,
): readonly SkillTreeNodeSpec[] {
  const actives: readonly SkillId[] = SECT_SPECS[sectId].activeSkills;
  return SKILL_BRANCH_IDS.flatMap((branch) =>
    columns[branch].map(
      (skillId, row): SkillTreeNodeSpec => ({
        skillId,
        branch,
        tier: (row + 1) as SkillTier,
        kind: actives.includes(skillId) ? "active" : "buff",
      }),
    ),
  );
}

export const SKILL_TREES: Readonly<
  Record<SectId, readonly SkillTreeNodeSpec[]>
> = {
  huyenLoi: sectTree("huyenLoi", {
    docTon: ["lienLoi", "loiTruongTran", "thienTeTanLoi", "danLoiQuyNguyen"],
    thienQuan: ["loiTrong", "tranPhu", "thienLoiVong", "lietDiaChan"],
    hoPhap: [
      "loiKiemTran",
      "hoTheLoiCuong",
      "banThachLoiGiap",
      "nguLoiOanhDinh",
    ],
  }),
  lietHoa: sectTree("lietHoa", {
    docTon: ["hoaTienLienChau", "viemBocTram", "chuTuocAn", "nhienHuyetCong"],
    thienQuan: [
      "phiDaoHoiToan",
      "hoaLienTram",
      "hoaVuManThien",
      "phuongHoangNietBan",
    ],
    hoPhap: [
      "xichViemXung",
      "phanThanQuyet",
      "duongViemHoTam",
      "cuuDuongLienHoa",
    ],
  }),
};
