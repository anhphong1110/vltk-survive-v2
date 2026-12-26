import type { SkillSpec } from "../../data/schema.ts";
import { HUYEN_LOI_SKILL_SPECS } from "../../data/skills/huyenLoi.ts";
import { LIET_HOA_SKILL_SPECS } from "../../data/skills/lietHoa.ts";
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
  return registerSpecs(registry, HUYEN_LOI_SKILL_SPECS);
}

export function registerLietHoaSkills(
  registry: SkillRegistry,
): SkillRegistry {
  return registerSpecs(registry, LIET_HOA_SKILL_SPECS);
}
