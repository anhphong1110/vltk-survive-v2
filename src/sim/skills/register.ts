import type { SkillSpec } from "../../data/schema.ts";
import { HUYEN_LOI_SKILL_SPECS } from "../../data/skills/huyenLoi.ts";
import type { SkillDefinition } from "../definitions.ts";
import type { SkillRegistry } from "../registries.ts";
import { createActiveSkill } from "./activeSkill.ts";
import { createBuffSkill } from "./buffSkill.ts";

export function createSkillFromSpec(spec: SkillSpec): SkillDefinition {
  return spec.kind === "active"
    ? createActiveSkill(spec)
    : createBuffSkill(spec);
}

export function registerHuyenLoiSkills(
  registry: SkillRegistry,
): SkillRegistry {
  for (const spec of HUYEN_LOI_SKILL_SPECS) {
    registry.register(createSkillFromSpec(spec));
  }
  return registry;
}
