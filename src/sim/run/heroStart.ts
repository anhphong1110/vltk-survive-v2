import {
  HERO_BASE_STATS,
  type HeroComputedStats,
  type HeroState,
} from "../../contracts/hero.ts";
import { SECT_SPECS, type SectId } from "../../contracts/skills.ts";

export const RUN_BASE_STATS: HeroComputedStats = {
  ...HERO_BASE_STATS,
  damageMultiplier: 1,
  attackSpeedMultiplier: 1,
  critChance: 0.05,
  critMultiplier: 1.5,
  armorPen: 0,
  lifeSteal: 0,
  pickupRadius: 80,
};

export function startingHero(sectId: SectId): HeroState {
  const [skillId] = SECT_SPECS[sectId].activeSkills;
  return {
    sectId,
    level: 1,
    xp: 0,
    hp: RUN_BASE_STATS.maxHp,
    activeSkills: [{ skillId: skillId!, level: 1, variantId: null }],
    buffSkills: [],
    unspentSkillPoints: 0,
    reserveActiveSkills: [],
    reserveBuffSkills: [],
  };
}
