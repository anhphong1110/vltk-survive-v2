import type { SkillTag } from "../../contracts/skills.ts";

export function hasAny(
  tags: readonly SkillTag[],
  wanted: readonly SkillTag[],
): boolean {
  for (let index = 0; index < wanted.length; index += 1) {
    if (tags.includes(wanted[index]!)) return true;
  }
  return false;
}
