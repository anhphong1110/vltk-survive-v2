import type { SkillSpec } from "../schema.ts";
import { HUYEN_LOI_SKILL_SPECS } from "./huyenLoi.ts";
import { LIET_HOA_SKILL_SPECS } from "./lietHoa.ts";

export const ALL_SKILL_SPECS: readonly SkillSpec[] = [
  ...HUYEN_LOI_SKILL_SPECS,
  ...LIET_HOA_SKILL_SPECS,
];
