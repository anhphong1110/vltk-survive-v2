import {
  SECTS,
  SECT_SPECS,
  TREE_ONLY_SKILLS,
  type SectId,
  type SkillId,
} from "../../contracts/skills.ts";
import type { ElementId } from "../../contracts/elements.ts";
import type { MetaSave } from "../../contracts/storage.ts";
import { SECT_NAMES, skillName } from "../shared/labels.ts";

export const PLAYABLE_SECTS: readonly SectId[] = ["huyenLoi", "lietHoa"];

export function canPlaySect(sectId: SectId, meta: MetaSave): boolean {
  if (!PLAYABLE_SECTS.includes(sectId)) return false;
  const unlockedFromStart = SECT_SPECS[sectId].unlockedByBossWave === null;
  return unlockedFromStart || meta.unlockedSects.includes(sectId);
}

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

export function sectSelectVm(meta: MetaSave): SectCardVm[] {
  return SECTS.map((sectId) => {
    const skills: readonly SkillId[] = SECT_SPECS[sectId].activeSkills.filter(
      (skillId) => !TREE_ONLY_SKILLS.includes(skillId),
    );
    const playable = canPlaySect(sectId, meta);
    return {
      ...SECT_TEXT[sectId],
      sectId,
      name: SECT_NAMES[sectId],
      elementId: SECT_SPECS[sectId].element,
      skills: playable ? skills.map(skillName) : [],
      playable,
      lockText: playable ? null : unlockRequirement(sectId),
    };
  });
}
