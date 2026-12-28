import type { SectId } from "../../contracts/skills.ts";
import type { SkillSpec } from "../schema.ts";
import { HUYEN_LOI_SKILL_SPECS } from "./huyenLoi.ts";
import { HUYEN_LOI_EXTRA_SKILL_SPECS } from "./huyenLoiExtra.ts";
import { LIET_HOA_SKILL_SPECS } from "./lietHoa.ts";
import { LIET_HOA_EXTRA_SKILL_SPECS } from "./lietHoaExtra.ts";

export const SECT_SKILL_SPECS: Readonly<Record<SectId, readonly SkillSpec[]>> =
  {
    huyenLoi: [...HUYEN_LOI_SKILL_SPECS, ...HUYEN_LOI_EXTRA_SKILL_SPECS],
    lietHoa: [...LIET_HOA_SKILL_SPECS, ...LIET_HOA_EXTRA_SKILL_SPECS],
  };

export const ALL_SKILL_SPECS: readonly SkillSpec[] = [
  ...SECT_SKILL_SPECS.huyenLoi,
  ...SECT_SKILL_SPECS.lietHoa,
];
