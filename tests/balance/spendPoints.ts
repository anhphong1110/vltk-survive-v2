import type { HeroState } from "../../src/contracts/hero.ts";
import { createRng, seedRngState } from "../../src/contracts/rng.ts";
import type { LevelUpOption } from "../../src/contracts/run.ts";
import type { SkillLevel } from "../../src/contracts/skills.ts";
import { SKILL_TREES } from "../../src/data/skills/skillTree.ts";
import {
  canInvestSkill,
  needsVariantChoice,
  skillLevelOf,
} from "../../src/rules/skillTree.ts";
import { levelUpCandidates, preferredLevelUp } from "../../src/sim/index.ts";
import type { Run } from "../../src/sim/run.ts";

const OFFER_SIZE = 4;
const GATEWAY_LEVEL_CAP = 5;

function variantKeyFor(hero: HeroState, option: LevelUpOption) {
  return option.kind !== "variant" && needsVariantChoice(hero, option.skillId)
    ? "a"
    : undefined;
}

function randomOffer(run: Run, pool: LevelUpOption[]): LevelUpOption[] {
  const { level, unspentSkillPoints } = run.hero;
  const seed = run.seed + level * 101 + unspentSkillPoints;
  const rng = createRng(seedRngState(seed, "loot"));
  const count = Math.min(OFFER_SIZE, pool.length);
  for (let index = 0; index < count; index += 1) {
    const pick = rng.nextInt(index, pool.length);
    [pool[index], pool[pick]] = [pool[pick]!, pool[index]!];
  }
  return pool.slice(0, count);
}

function defensePathOf(run: Run) {
  return SKILL_TREES[run.hero.sectId].filter(
    (node) => node.branch === "hoPhap" && node.tier <= 2,
  );
}

function defensePathStep(run: Run): LevelUpOption | null {
  const { hero } = run;
  const [gateway, defense] = defensePathOf(run);
  if (gateway === undefined || defense === undefined) return null;
  if (skillLevelOf(hero, defense.skillId) > 0) return null;
  const { skillId } = canInvestSkill(hero, defense.skillId) ? defense : gateway;
  const level = skillLevelOf(hero, skillId);
  return level === 0
    ? { kind: "learn", skillId }
    : { kind: "upgrade", skillId, toLevel: (level + 1) as SkillLevel };
}

function preferredInvestment(run: Run): LevelUpOption | undefined {
  const { hero } = run;
  const gatewayId = defensePathOf(run)[0]?.skillId;
  const investable = levelUpCandidates(hero, (id) =>
    run.isSkillAvailable(id),
  ).filter(
    (option) =>
      option.kind !== "variant" &&
      (option.kind === "learn" ||
        option.skillId !== gatewayId ||
        option.toLevel <= GATEWAY_LEVEL_CAP) &&
      canInvestSkill(hero, option.skillId, variantKeyFor(hero, option)),
  );
  const options = randomOffer(run, investable);
  return options[preferredLevelUp(hero, options)];
}

export function spendSkillPoints(run: Run): void {
  while (run.hero.unspentSkillPoints > 0) {
    const option = defensePathStep(run) ?? preferredInvestment(run);
    if (option === undefined || option.kind === "variant") return;
    const variantKey = variantKeyFor(run.hero, option);
    if (!run.investSkill(option.skillId, variantKey).ok) return;
  }
}
