import type { HeroState } from "../../../src/contracts/hero.ts";
import {
  SKILL_BRANCH_IDS,
  SKILL_VARIANT_LEVEL,
  type SkillBranchId,
  type SkillTreeNodeSpec,
  type SkillVariantKey,
} from "../../../src/contracts/skills.ts";
import { isBossWave } from "../../../src/contracts/waves.ts";
import { SKILL_TREES } from "../../../src/data/skills/skillTree.ts";
import {
  branchPoints,
  canInvestSkill,
  needsVariantChoice,
  skillLevelOf,
} from "../../../src/rules/skillTree.ts";
import type { Run } from "../../../src/sim/run.ts";
import { equipLoadout } from "./equipSlots.ts";
import {
  ARCHETYPE_POLICIES,
  type ArchetypeId,
  type ArchetypePolicy,
  type BranchWeights,
} from "./policies.ts";

export interface Investment {
  readonly node: SkillTreeNodeSpec;
  readonly variantKey: SkillVariantKey | undefined;
}

function priorityOf(
  hero: HeroState,
  node: SkillTreeNodeSpec,
  upgrades: ArchetypePolicy["upgrades"],
): number {
  const level = skillLevelOf(hero, node.skillId);
  if (upgrades === "spread") return node.tier - level * 10;
  if (level === 0) return 300 + node.tier;
  if (node.kind === "active" && level < SKILL_VARIANT_LEVEL) {
    return 200 + level * 10 + node.tier;
  }
  return 100 + node.tier * 10 + level;
}

function bestInBranch(
  hero: HeroState,
  branch: SkillBranchId,
  policy: ArchetypePolicy,
): Investment | null {
  let best: Investment | null = null;
  for (const node of SKILL_TREES[hero.sectId]) {
    if (node.branch !== branch) continue;
    const variantKey = needsVariantChoice(hero, node.skillId)
      ? policy.variantFor(branch)
      : undefined;
    if (!canInvestSkill(hero, node.skillId, variantKey)) continue;
    const priority = priorityOf(hero, node, policy.upgrades);
    if (
      best === null ||
      priority > priorityOf(hero, best.node, policy.upgrades)
    ) {
      best = { node, variantKey };
    }
  }
  return best;
}

function spentPoints(hero: HeroState): number {
  return SKILL_BRANCH_IDS.reduce(
    (sum, branch) => sum + branchPoints(hero, branch),
    0,
  );
}

function branchesByDeficit(
  hero: HeroState,
  weights: BranchWeights,
): SkillBranchId[] {
  const next = spentPoints(hero) + 1;
  const deficit = (branch: SkillBranchId): number =>
    weights[branch] * next - branchPoints(hero, branch);
  return [...SKILL_BRANCH_IDS].sort((a, b) => deficit(b) - deficit(a));
}

export function nextInvestment(
  hero: HeroState,
  policy: ArchetypePolicy,
): Investment | null {
  const weights = policy.weightsAt(spentPoints(hero));
  for (const branch of branchesByDeficit(hero, weights)) {
    const investment = bestInBranch(hero, branch, policy);
    if (investment !== null) return investment;
  }
  return null;
}

export function archetypeSpender(id: ArchetypeId): (run: Run) => void {
  const policy = ARCHETYPE_POLICIES[id];
  return (run) => {
    while (run.hero.unspentSkillPoints > 0) {
      const investment = nextInvestment(run.hero, policy);
      if (investment === null) break;
      const { node, variantKey } = investment;
      const result = run.investSkill(node.skillId, variantKey);
      if (!result.ok) throw new Error(`${node.skillId}: ${result.reason}`);
    }
    if (policy.slots === "kept") return;
    const forBoss =
      policy.slots === "swappedForBoss" && isBossWave(run.wave + 1);
    equipLoadout(run, policy.weightsAt(spentPoints(run.hero)), forBoss);
  };
}
