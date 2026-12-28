import type {
  LearnedActiveSkill,
  LearnedBuffSkill,
  SectId,
} from "./skills.ts";

export interface HeroBaseStats {
  readonly maxHp: number;
  readonly armor: number;
  readonly moveSpeed: number;
  readonly dashDistance: number;
  readonly dashCooldownSeconds: number;
  readonly dashInvulnerableSeconds: number;
}

export const HERO_BASE_STATS: HeroBaseStats = {
  maxHp: 120,
  armor: 2,
  moveSpeed: 240,
  dashDistance: 160,
  dashCooldownSeconds: 2.2,
  dashInvulnerableSeconds: 0.18,
};

export interface HeroComputedStats extends HeroBaseStats {
  readonly damageMultiplier: number;
  readonly attackSpeedMultiplier: number;
  readonly critChance: number;
  readonly critMultiplier: number;
  readonly armorPen: number;
  readonly lifeSteal: number;
  readonly pickupRadius: number;
}

export interface HeroState {
  readonly sectId: SectId;
  readonly level: number;
  readonly xp: number;
  readonly hp: number;
  readonly activeSkills: readonly LearnedActiveSkill[];
  readonly buffSkills: readonly LearnedBuffSkill[];
  readonly unspentSkillPoints: number;
  readonly reserveActiveSkills?: readonly LearnedActiveSkill[];
  readonly reserveBuffSkills?: readonly LearnedBuffSkill[];
}

export type HeroBuildState = Omit<
  HeroState,
  "hp" | "xp" | "unspentSkillPoints"
>;

export const HEAL_AFTER_WAVE = 0.35;
export const HEAL_AFTER_BOSS = 1;
export const HEAL_AT_REST = 0.25;

function assertLevel(level: number): void {
  if (!Number.isInteger(level) || level < 1) {
    throw new RangeError(`Level must be a positive integer: ${level}`);
  }
}

export function xpToNext(level: number): number {
  assertLevel(level);
  return Math.round(35 + 18 * level + 2.5 * level ** 2);
}

export function totalXpAtLevel(level: number): number {
  assertLevel(level);
  let total = 0;
  for (let reached = 1; reached < level; reached += 1) {
    total += xpToNext(reached);
  }
  return total;
}

export interface XpProgress {
  readonly level: number;
  readonly xp: number;
}

export function addXp(progress: XpProgress, gained: number): XpProgress {
  if (!Number.isFinite(gained) || gained < 0) {
    throw new RangeError(`Gained XP must be finite and >= 0: ${gained}`);
  }
  let level = progress.level;
  let xp = progress.xp + gained;
  let required = xpToNext(level);
  while (xp >= required) {
    xp -= required;
    level += 1;
    required = xpToNext(level);
  }
  return { level, xp };
}
