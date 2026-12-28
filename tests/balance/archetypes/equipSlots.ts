import type { HeroState } from "../../../src/contracts/hero.ts";
import type { SkillId } from "../../../src/contracts/skills.ts";
import { ALL_SKILL_SPECS } from "../../../src/data/skills/catalog.ts";
import {
  branchPoints,
  skillTreeNode,
} from "../../../src/rules/skillTree.ts";
import type { Run } from "../../../src/sim/run.ts";
import type { BranchWeights } from "./policies.ts";

const TIER_BONUS = 0.35;
const BOSS_FIT_BONUS = 1.5;

function isSingleTarget(skillId: SkillId): boolean {
  const spec = ALL_SKILL_SPECS.find(({ id }) => id === skillId);
  const tags: readonly string[] = spec && "tags" in spec ? spec.tags : [];
  return tags.includes("single");
}

function scoreOf(
  hero: HeroState,
  skill: { readonly skillId: SkillId; readonly level: number },
  weights: BranchWeights,
  forBoss: boolean,
): number {
  const node = skillTreeNode(hero, skill.skillId)!;
  const power = skill.level * (1 + TIER_BONUS * (node.tier - 1));
  const focus = 1 + weights[node.branch];
  const fit = forBoss && isSingleTarget(skill.skillId) ? BOSS_FIT_BONUS : 1;
  return power * focus * fit + branchPoints(hero, node.branch) / 1000;
}

type Kind = "activeSkills" | "buffSkills";

const RESERVE_OF = {
  activeSkills: "reserveActiveSkills",
  buffSkills: "reserveBuffSkills",
} as const;

function equipBest(
  run: Run,
  kind: Kind,
  weights: BranchWeights,
  forBoss: boolean,
): void {
  const { hero } = run;
  const equipped = hero[kind];
  const reserve = hero[RESERVE_OF[kind]] ?? [];
  const wanted = [...equipped, ...reserve]
    .map((skill) => ({
      skillId: skill.skillId,
      score: scoreOf(hero, skill, weights, forBoss),
    }))
    .sort((a, b) => b.score - a.score)
    .slice(0, equipped.length)
    .map(({ skillId }) => skillId as SkillId);
  for (const skillId of wanted) {
    const slots: readonly SkillId[] = run.hero[kind].map((s) => s.skillId);
    if (slots.includes(skillId)) continue;
    const index = slots.findIndex((id) => !wanted.includes(id));
    const swap = run.swapSkillSlot(skillId, index);
    if (!swap.ok) throw new Error(`Cannot equip ${skillId}: ${swap.reason}`);
  }
}

export function equipLoadout(
  run: Run,
  weights: BranchWeights,
  forBoss: boolean,
): void {
  equipBest(run, "activeSkills", weights, forBoss);
  equipBest(run, "buffSkills", weights, forBoss);
}
