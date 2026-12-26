import type { HeroState } from "../../contracts/hero.ts";
import type { LevelUpOption } from "../../contracts/run.ts";
import type { SkillId } from "../../contracts/skills.ts";
import {
  applyLevelUp,
  levelUpCandidates,
  preferredLevelUp,
  variantChoicesFor,
} from "./levelUp.ts";

function preferred(
  hero: HeroState,
  options: readonly LevelUpOption[],
): LevelUpOption {
  return options[preferredLevelUp(hero, options)]!;
}

function levelOnce(
  hero: HeroState,
  isAvailable: (skillId: SkillId) => boolean,
): HeroState {
  const leveled = { ...hero, level: hero.level + 1 };
  const options = levelUpCandidates(hero, isAvailable);
  if (options.length === 0) return leveled;
  const choice = preferred(hero, options);
  const variants = variantChoicesFor(hero, choice);
  return applyLevelUp(
    leveled,
    variants === null ? choice : preferred(hero, variants),
  );
}

export function referenceBuild(
  start: HeroState,
  level: number,
  isAvailable: (skillId: SkillId) => boolean,
): HeroState {
  let hero = start;
  while (hero.level < level) hero = levelOnce(hero, isAvailable);
  return hero;
}
