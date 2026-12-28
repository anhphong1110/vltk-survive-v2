import type { HeroState } from "../contracts/hero.ts";
import {
  MAX_ACTIVE_SKILL_SLOTS,
  MAX_BUFF_SKILL_SLOTS,
  MAX_SKILL_LEVEL,
  SECT_SPECS,
  SKILL_TIER_UNLOCK_POINTS,
  SKILL_VARIANT_LEVEL,
  skillVariantId,
  type LearnedActiveSkill,
  type LearnedBuffSkill,
  type SkillBranchId,
  type SkillId,
  type SkillLevel,
  type SkillTier,
  type SkillTreeNodeSpec,
  type SkillVariantKey,
} from "../contracts/skills.ts";
import { SKILL_TREES } from "../data/skills/skillTree.ts";

export const STARTER_FLOOR_PER_LEVEL = 0.03;
export const STARTER_FLOOR_MAX = 0.3;

export type SkillGuidanceHint = "unlockVariant" | "focusOneSkill";

type SkillHolder = Pick<
  HeroState,
  | "sectId"
  | "activeSkills"
  | "buffSkills"
  | "reserveActiveSkills"
  | "reserveBuffSkills"
>;

export function learnedActiveSkills(
  hero: SkillHolder,
): readonly LearnedActiveSkill[] {
  return [...hero.activeSkills, ...(hero.reserveActiveSkills ?? [])];
}

export function learnedBuffSkills(
  hero: SkillHolder,
): readonly LearnedBuffSkill[] {
  return [...hero.buffSkills, ...(hero.reserveBuffSkills ?? [])];
}

export function learnedSkills(
  hero: SkillHolder,
): readonly (LearnedActiveSkill | LearnedBuffSkill)[] {
  return [...learnedActiveSkills(hero), ...learnedBuffSkills(hero)];
}

export function skillLevelOf(hero: SkillHolder, skillId: SkillId): number {
  const skill = learnedSkills(hero).find((entry) => entry.skillId === skillId);
  return skill?.level ?? 0;
}

export function skillTreeNode(
  hero: Pick<HeroState, "sectId">,
  skillId: SkillId,
): SkillTreeNodeSpec | undefined {
  return SKILL_TREES[hero.sectId].find((node) => node.skillId === skillId);
}

export function branchPoints(hero: SkillHolder, branch: SkillBranchId): number {
  return learnedSkills(hero).reduce(
    (sum, skill) =>
      skillTreeNode(hero, skill.skillId)?.branch === branch
        ? sum + skill.level
        : sum,
    0,
  );
}

export function isTierUnlocked(
  hero: SkillHolder,
  tier: SkillTier,
  branch: SkillBranchId,
): boolean {
  return branchPoints(hero, branch) >= SKILL_TIER_UNLOCK_POINTS[tier];
}

export function needsVariantChoice(
  hero: SkillHolder,
  skillId: SkillId,
): boolean {
  return (
    skillTreeNode(hero, skillId)?.kind === "active" &&
    skillLevelOf(hero, skillId) === SKILL_VARIANT_LEVEL - 1
  );
}

export function canInvestSkill(
  hero: HeroState,
  skillId: SkillId,
  variantKey?: SkillVariantKey,
): boolean {
  const node = skillTreeNode(hero, skillId);
  if (node === undefined || hero.unspentSkillPoints < 1) return false;
  if (!isTierUnlocked(hero, node.tier, node.branch)) return false;
  if (skillLevelOf(hero, skillId) >= MAX_SKILL_LEVEL) return false;
  return needsVariantChoice(hero, skillId) === (variantKey !== undefined);
}

export function canGainSkillLevel(hero: SkillHolder): boolean {
  return SKILL_TREES[hero.sectId].some(
    (node) => skillLevelOf(hero, node.skillId) < MAX_SKILL_LEVEL,
  );
}

function learnActive(hero: HeroState, skill: LearnedActiveSkill): HeroState {
  if (hero.activeSkills.length < MAX_ACTIVE_SKILL_SLOTS) {
    return { ...hero, activeSkills: [...hero.activeSkills, skill] };
  }
  const reserve = hero.reserveActiveSkills ?? [];
  return { ...hero, reserveActiveSkills: [...reserve, skill] };
}

function learnBuff(hero: HeroState, skill: LearnedBuffSkill): HeroState {
  if (hero.buffSkills.length < MAX_BUFF_SKILL_SLOTS) {
    return { ...hero, buffSkills: [...hero.buffSkills, skill] };
  }
  const reserve = hero.reserveBuffSkills ?? [];
  return { ...hero, reserveBuffSkills: [...reserve, skill] };
}

function learnSkill(hero: HeroState, skillId: SkillId): HeroState {
  const spec = SECT_SPECS[hero.sectId];
  const active = spec.activeSkills.find((id) => id === skillId);
  if (active !== undefined) {
    return learnActive(hero, { skillId: active, level: 1, variantId: null });
  }
  const buff = spec.buffSkills.find((id) => id === skillId)!;
  return learnBuff(hero, { skillId: buff, level: 1 });
}

function raiseSkill(
  hero: HeroState,
  skillId: SkillId,
  variantKey: SkillVariantKey | undefined,
): HeroState {
  const level = (skillLevelOf(hero, skillId) + 1) as SkillLevel;
  const active = (skill: LearnedActiveSkill): LearnedActiveSkill => {
    if (skill.skillId !== skillId) return skill;
    const variantId =
      variantKey === undefined
        ? skill.variantId
        : skillVariantId(skill.skillId, variantKey);
    return { ...skill, level, variantId };
  };
  const buff = (skill: LearnedBuffSkill): LearnedBuffSkill =>
    skill.skillId === skillId ? { ...skill, level } : skill;
  return {
    ...hero,
    activeSkills: hero.activeSkills.map(active),
    buffSkills: hero.buffSkills.map(buff),
    reserveActiveSkills: (hero.reserveActiveSkills ?? []).map(active),
    reserveBuffSkills: (hero.reserveBuffSkills ?? []).map(buff),
  };
}

export function investSkillPoint(
  hero: HeroState,
  skillId: SkillId,
  variantKey?: SkillVariantKey,
): HeroState {
  if (!canInvestSkill(hero, skillId, variantKey)) {
    throw new RangeError(`Cannot invest a point in ${skillId}`);
  }
  const invested =
    skillLevelOf(hero, skillId) === 0
      ? learnSkill(hero, skillId)
      : raiseSkill(hero, skillId, variantKey);
  return { ...invested, unspentSkillPoints: hero.unspentSkillPoints - 1 };
}

interface Swapped<Skill> {
  readonly equipped: readonly Skill[];
  readonly reserve: readonly Skill[];
}

function swapped<Skill extends { readonly skillId: SkillId }>(
  equipped: readonly Skill[],
  reserve: readonly Skill[],
  reserveSkillId: SkillId,
  equippedIndex: number,
): Swapped<Skill> | null {
  const from = reserve.findIndex((skill) => skill.skillId === reserveSkillId);
  const incoming = reserve[from];
  const outgoing = equipped[equippedIndex];
  if (incoming === undefined || outgoing === undefined) return null;
  return {
    equipped: equipped.map((skill, index) =>
      index === equippedIndex ? incoming : skill,
    ),
    reserve: reserve.map((skill, index) =>
      index === from ? outgoing : skill,
    ),
  };
}

function swappedHero(
  hero: HeroState,
  reserveSkillId: SkillId,
  equippedIndex: number,
): HeroState | null {
  const actives = swapped(
    hero.activeSkills,
    hero.reserveActiveSkills ?? [],
    reserveSkillId,
    equippedIndex,
  );
  if (actives !== null) {
    return {
      ...hero,
      activeSkills: actives.equipped,
      reserveActiveSkills: actives.reserve,
    };
  }
  const buffs = swapped(
    hero.buffSkills,
    hero.reserveBuffSkills ?? [],
    reserveSkillId,
    equippedIndex,
  );
  if (buffs === null) return null;
  return {
    ...hero,
    buffSkills: buffs.equipped,
    reserveBuffSkills: buffs.reserve,
  };
}

export function canSwapSkillSlot(
  hero: HeroState,
  reserveSkillId: SkillId,
  equippedIndex: number,
): boolean {
  return swappedHero(hero, reserveSkillId, equippedIndex) !== null;
}

export function swapSkillSlot(
  hero: HeroState,
  reserveSkillId: SkillId,
  equippedIndex: number,
): HeroState {
  const next = swappedHero(hero, reserveSkillId, equippedIndex);
  if (next === null) {
    throw new RangeError(
      `Cannot swap ${reserveSkillId} into slot ${equippedIndex}`,
    );
  }
  return next;
}

export function starterFloorMultiplier(
  hero: SkillHolder & Pick<HeroState, "level">,
  skillId: SkillId,
): number {
  const [starter] = SECT_SPECS[hero.sectId].activeSkills;
  if (skillId !== starter) return 1;
  if (skillLevelOf(hero, skillId) >= SKILL_VARIANT_LEVEL) return 1;
  const hasVariant = learnedActiveSkills(hero).some(
    (skill) => skill.variantId !== null,
  );
  if (hasVariant) return 1;
  const bonus = Math.max(0, hero.level - 1) * STARTER_FLOOR_PER_LEVEL;
  return 1 + Math.min(STARTER_FLOOR_MAX, bonus);
}

export function softGuidanceHint(
  hero: SkillHolder & Pick<HeroState, "level">,
): SkillGuidanceHint | null {
  const hasVariant = learnedActiveSkills(hero).some(
    (skill) => skill.variantId !== null,
  );
  if (hero.level >= 12 && !hasVariant) return "unlockVariant";
  const focused = learnedSkills(hero).some((skill) => skill.level >= 3);
  return hero.level >= 8 && !focused ? "focusOneSkill" : null;
}
