import {
  MAX_ACTIVE_SKILL_SLOTS,
  MAX_BUFF_SKILL_SLOTS,
  MAX_SKILL_LEVEL,
  SECT_SPECS,
  SKILL_VARIANT_KEYS,
  SKILL_VARIANT_LEVEL,
  skillVariantId,
  TREE_ONLY_SKILLS,
  type ActiveSkillId,
  type SkillId,
  type SkillLevel,
} from "../../contracts/skills.ts";
import type { HeroState } from "../../contracts/hero.ts";
import type { Rng } from "../../contracts/rng.ts";
import type { LevelUpOption } from "../../contracts/run.ts";
import { ALL_SKILL_SPECS } from "../../data/skills/catalog.ts";

export const LEVEL_UP_CHOICES = 3;

export function levelUpCandidates(
  hero: HeroState,
  isAvailable: (skillId: SkillId) => boolean,
): LevelUpOption[] {
  const sect = SECT_SPECS[hero.sectId];
  const learned = [...hero.activeSkills, ...hero.buffSkills];
  const owned = new Set<SkillId>(learned.map((skill) => skill.skillId));
  const unlearned = (ids: readonly SkillId[], hasRoom: boolean): SkillId[] =>
    hasRoom
      ? ids.filter(
          (id) =>
            !owned.has(id) &&
            !TREE_ONLY_SKILLS.includes(id) &&
            isAvailable(id),
        )
      : [];
  const learnable = [
    ...unlearned(
      sect.activeSkills,
      hero.activeSkills.length < MAX_ACTIVE_SKILL_SLOTS,
    ),
    ...unlearned(
      sect.buffSkills,
      hero.buffSkills.length < MAX_BUFF_SKILL_SLOTS,
    ),
  ];
  return [
    ...learned
      .filter((skill) => skill.level < MAX_SKILL_LEVEL)
      .map(
        (skill): LevelUpOption => ({
          kind: "upgrade",
          skillId: skill.skillId,
          toLevel: (skill.level + 1) as SkillLevel,
        }),
      ),
    ...learnable.map(
      (skillId): LevelUpOption => ({ kind: "learn", skillId }),
    ),
  ];
}

export function rollLevelUpOptions(
  hero: HeroState,
  isAvailable: (skillId: SkillId) => boolean,
  rng: Rng,
): LevelUpOption[] {
  const pool = levelUpCandidates(hero, isAvailable);
  const count = Math.min(LEVEL_UP_CHOICES, pool.length);
  for (let index = 0; index < count; index += 1) {
    const pick = rng.nextInt(index, pool.length);
    [pool[index], pool[pick]] = [pool[pick]!, pool[index]!];
  }
  return pool.slice(0, count);
}

function activeSkillOf(hero: HeroState, skillId: SkillId): ActiveSkillId | null {
  return (
    hero.activeSkills.find((skill) => skill.skillId === skillId)?.skillId ?? null
  );
}

export function variantChoicesFor(
  hero: HeroState,
  option: LevelUpOption,
): LevelUpOption[] | null {
  if (option.kind !== "upgrade" || option.toLevel !== SKILL_VARIANT_LEVEL) {
    return null;
  }
  const skillId = activeSkillOf(hero, option.skillId);
  if (skillId === null) return null;
  return SKILL_VARIANT_KEYS.map((key) => ({
    kind: "variant",
    variantId: skillVariantId(skillId, key),
  }));
}

export function applyLevelUp(hero: HeroState, option: LevelUpOption): HeroState {
  if (option.kind === "variant") {
    return {
      ...hero,
      activeSkills: hero.activeSkills.map((skill) =>
        option.variantId.startsWith(`${skill.skillId}-`)
          ? { ...skill, level: SKILL_VARIANT_LEVEL, variantId: option.variantId }
          : skill,
      ),
    };
  }
  const { skillId } = option;
  if (option.kind === "learn") {
    const active = SECT_SPECS[hero.sectId].activeSkills.find(
      (id) => id === skillId,
    );
    if (active !== undefined) {
      const learned = { skillId: active, level: 1, variantId: null } as const;
      return { ...hero, activeSkills: [...hero.activeSkills, learned] };
    }
    const buff = SECT_SPECS[hero.sectId].buffSkills.find((id) => id === skillId);
    if (buff === undefined) throw new Error(`Not a sect skill: ${skillId}`);
    return {
      ...hero,
      buffSkills: [...hero.buffSkills, { skillId: buff, level: 1 }],
    };
  }
  if (variantChoicesFor(hero, option) !== null) {
    throw new Error(`Skill ${skillId} needs a variant choice`);
  }
  const level = option.toLevel;
  return {
    ...hero,
    activeSkills: hero.activeSkills.map((skill) =>
      skill.skillId === skillId ? { ...skill, level } : skill,
    ),
    buffSkills: hero.buffSkills.map((skill) =>
      skill.skillId === skillId ? { ...skill, level } : skill,
    ),
  };
}

const DEFENSIVE_BUFF_IDS: ReadonlySet<SkillId> = new Set(
  ALL_SKILL_SPECS
    .filter((spec) => spec.kind === "buff" && spec.role === "defense")
    .map((spec) => spec.id),
);

function priorityOf(hero: HeroState, option: LevelUpOption): number {
  if (option.kind === "variant") return option.variantId.endsWith("-a") ? 1 : 0;
  if (option.kind === "upgrade") return option.toLevel;
  if (DEFENSIVE_BUFF_IDS.has(option.skillId)) return 110;
  const isActive = SECT_SPECS[hero.sectId].activeSkills.some(
    (id) => id === option.skillId,
  );
  return isActive ? 100 : 50;
}

export function preferredLevelUp(
  hero: HeroState,
  options: readonly LevelUpOption[],
): number {
  let best = 0;
  for (let index = 1; index < options.length; index += 1) {
    if (priorityOf(hero, options[index]!) > priorityOf(hero, options[best]!)) {
      best = index;
    }
  }
  return best;
}
