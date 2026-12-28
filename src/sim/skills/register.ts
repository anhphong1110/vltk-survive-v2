import type { SkillSpec } from "../../data/schema.ts";
import { SECT_SKILL_SPECS } from "../../data/skills/catalog.ts";
import type { SkillDefinition } from "../definitions.ts";
import type { SkillRegistry } from "../registries.ts";
import { createActiveSkill } from "./activeSkill.ts";
import { createBuffSkill } from "./buffSkill.ts";

export function createSkillFromSpec(spec: SkillSpec): SkillDefinition {
  return spec.kind === "active"
    ? createActiveSkill(spec)
    : createBuffSkill(spec);
}

function registerSpecs(
  registry: SkillRegistry,
  specs: readonly SkillSpec[],
): SkillRegistry {
  for (const spec of specs) registry.register(createSkillFromSpec(spec));
  return registry;
}

export function registerHuyenLoiSkills(
  registry: SkillRegistry,
): SkillRegistry {
  return registerSpecs(registry, SECT_SKILL_SPECS.huyenLoi);
}

export function registerLietHoaSkills(
  registry: SkillRegistry,
): SkillRegistry {
  return registerSpecs(registry, SECT_SKILL_SPECS.lietHoa);
}
