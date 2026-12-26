import {
  SECTS,
  SECT_SPECS,
  type SectId,
  type SkillId,
} from "../contracts/skills.ts";
import type { ElementId } from "../contracts/elements.ts";
import type { MetaSave } from "../contracts/storage.ts";
import { SECT_NAMES, skillName } from "./labels.ts";

export const PLAYABLE_SECTS: readonly SectId[] = ["huyenLoi"];

export interface SectCardVm {
  readonly sectId: SectId;
  readonly name: string;
  readonly leader: string;
  readonly element: string;
  readonly elementId: ElementId;
  readonly style: string;
  readonly skills: readonly string[];
  readonly playable: boolean;
  readonly lockText: string | null;
}

interface SectText {
  readonly leader: string;
  readonly element: string;
  readonly style: string;
}

const SECT_TEXT: Readonly<Record<SectId, SectText>> = {
  huyenLoi: {
    leader: "Trương Cổ",
    element: "Thổ",
    style: "Kiểm soát đám đông, sét dây chuyền, kéo gom và ấn nổ.",
  },
  lietHoa: {
    leader: "Tô Yến",
    element: "Hỏa",
    style: "Cơ động, thiêu đốt, bắn xuyên và bùng nổ đơn mục tiêu.",
  },
};

export function unlockRequirement(sectId: SectId): string | null {
  const wave = SECT_SPECS[sectId].unlockedByBossWave;
  return wave === null ? null : `Hạ Trùm ải ${wave}`;
}

function lockText(sectId: SectId, meta: MetaSave): string | null {
  if (PLAYABLE_SECTS.includes(sectId)) return null;
  const requirement = unlockRequirement(sectId) ?? "";
  return meta.unlockedSects.includes(sectId)
    ? `${requirement} · Đã đạt, phái sắp ra mắt`
    : requirement;
}

export function sectSelectVm(meta: MetaSave): SectCardVm[] {
  return SECTS.map((sectId) => {
    const skills: readonly SkillId[] = SECT_SPECS[sectId].activeSkills;
    const playable = PLAYABLE_SECTS.includes(sectId);
    return {
      ...SECT_TEXT[sectId],
      sectId,
      name: SECT_NAMES[sectId],
      elementId: SECT_SPECS[sectId].element,
      skills: playable ? skills.map(skillName) : [],
      playable,
      lockText: lockText(sectId, meta),
    };
  });
}
