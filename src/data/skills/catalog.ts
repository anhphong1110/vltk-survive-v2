import type { SkillSpec } from "../schema.ts";
import { HUYEN_LOI_SKILL_SPECS } from "./huyenLoi.ts";

export const ALL_SKILL_SPECS: readonly SkillSpec[] = [
  ...HUYEN_LOI_SKILL_SPECS,
];
