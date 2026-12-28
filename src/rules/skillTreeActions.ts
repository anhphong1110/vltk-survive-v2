import {
  MAX_SKILL_LEVEL,
  type SkillId,
  type SkillLevel,
  type SkillVariantKey,
} from "../contracts/skills.ts";
import type { RunPhase, RunState } from "../contracts/run.ts";
import {
  INTERMISSION_PHASES,
  perform,
  phaseRefusal,
  refuse,
  type ActionCheck,
  type ActionResult,
} from "./actions.ts";
import {
  canInvestSkill,
  canSwapSkillSlot,
  investSkillPoint,
  skillLevelOf,
  swapSkillSlot,
} from "./skillTree.ts";

export const SKILL_TREE_PHASES: readonly RunPhase[] = [
  "pathMap",
  ...INTERMISSION_PHASES,
];

function investCheck(
  state: RunState,
  skillId: SkillId,
  variantKey: SkillVariantKey | undefined,
): ActionCheck {
  const blocked = phaseRefusal(state, SKILL_TREE_PHASES);
  if (blocked) return blocked;
  if (skillLevelOf(state.hero, skillId) >= MAX_SKILL_LEVEL) {
    return refuse("capReached");
  }
  return canInvestSkill(state.hero, skillId, variantKey)
    ? { ok: true, cost: 0 }
    : refuse("invalidTarget");
}

export function investSkill(
  state: RunState,
  skillId: SkillId,
  variantKey?: SkillVariantKey,
  isAvailable: (skillId: SkillId) => boolean = () => true,
): ActionResult {
  const check = isAvailable(skillId)
    ? investCheck(state, skillId, variantKey)
    : refuse("invalidTarget");
  return perform(state, "investSkill", check, () => {
    const hero = investSkillPoint(state.hero, skillId, variantKey);
    const level = skillLevelOf(hero, skillId) as SkillLevel;
    return {
      state: { ...state, hero },
      events: [{ type: "skillInvested", skillId, level }],
    };
  });
}

function swapCheck(
  state: RunState,
  reserveSkillId: SkillId,
  equippedIndex: number,
): ActionCheck {
  const blocked = phaseRefusal(state, SKILL_TREE_PHASES);
  if (blocked) return blocked;
  return canSwapSkillSlot(state.hero, reserveSkillId, equippedIndex)
    ? { ok: true, cost: 0 }
    : refuse("invalidTarget");
}

export function swapSkill(
  state: RunState,
  reserveSkillId: SkillId,
  equippedIndex: number,
): ActionResult {
  const check = swapCheck(state, reserveSkillId, equippedIndex);
  return perform(state, "swapSkillSlot", check, () => ({
    state: {
      ...state,
      hero: swapSkillSlot(state.hero, reserveSkillId, equippedIndex),
    },
    events: [
      { type: "skillSwapped", skillId: reserveSkillId, equippedIndex },
    ],
  }));
}
