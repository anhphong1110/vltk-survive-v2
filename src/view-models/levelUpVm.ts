import type { HeroState } from "../contracts/hero.ts";
import type { LevelUpOption } from "../contracts/run.ts";
import {
  SKILL_VARIANT_LEVEL,
  type SkillId,
  type SkillTag,
  type SkillVariantId,
} from "../contracts/skills.ts";
import type { SkillSpec } from "../data/schema/skills.ts";
import {
  TAG_NAMES,
  skillGlyph,
  skillName,
  skillSpec,
  variantLetter,
  variantSpec,
} from "./labels.ts";
import {
  activeForm,
  buffDetails,
  formDetails,
  skillDamage,
  skillDetails,
} from "./skillText.ts";

export interface LevelUpCardVm {
  readonly key: string;
  readonly kind: LevelUpOption["kind"];
  readonly name: string;
  readonly glyph: string;
  readonly levels: string;
  readonly badge: string | null;
  readonly tags: readonly string[];
  readonly details: readonly string[];
}

export interface LevelUpVm {
  readonly level: number;
  readonly title: string;
  readonly cards: readonly LevelUpCardVm[];
}

function tagNames(tags: readonly SkillTag[]): string[] {
  return tags.map((tag) => TAG_NAMES[tag]);
}

function upgradeDetails(
  spec: SkillSpec,
  fromLevel: number,
  variantId?: SkillVariantId,
): string[] {
  if (spec.kind === "buff") return buffDetails(spec, fromLevel + 1);
  const multiplier = activeForm(spec, variantId)?.damageMultiplier;
  return [
    `Sát thương ${skillDamage(spec, fromLevel, multiplier)} → ${skillDamage(spec, fromLevel + 1, multiplier)}`,
  ];
}

function currentVariant(hero: HeroState, skillId: SkillId) {
  const learned = hero.activeSkills.find((skill) => skill.skillId === skillId);
  return learned?.variantId ? variantSpec(learned.variantId) : null;
}

function variantCard(
  option: Extract<LevelUpOption, { kind: "variant" }>,
): LevelUpCardVm {
  const found = variantSpec(option.variantId);
  const letter = variantLetter(option.variantId);
  const name = found?.variant.name ?? option.variantId;
  const details = found
    ? formDetails(found.spec, SKILL_VARIANT_LEVEL, option.variantId)
    : [];
  return {
    key: option.variantId,
    kind: "variant",
    name,
    glyph: skillGlyph(name),
    levels: `${found?.spec.name ?? ""} · Cấp 3 → ${SKILL_VARIANT_LEVEL}`,
    badge: `Lv4 · Biến thể ${letter}`,
    tags: tagNames(found?.variant.tags ?? []),
    details,
  };
}

export function levelUpCard(
  hero: HeroState,
  option: LevelUpOption,
): LevelUpCardVm {
  if (option.kind === "variant") return variantCard(option);
  const { skillId } = option;
  const spec = skillSpec(skillId);
  const name = skillName(skillId);
  const variant = currentVariant(hero, skillId);
  const tags = tagNames(variant?.variant.tags ?? spec?.tags ?? []);
  const base = { kind: option.kind, glyph: skillGlyph(name), name, tags };
  if (option.kind === "learn") {
    return {
      ...base,
      key: `learn:${skillId}`,
      levels: "Mới → Cấp 1",
      badge: spec?.kind === "buff" ? "Buff mới" : "Chiêu mới",
      details: spec ? skillDetails(spec, 1) : [],
    };
  }
  const variantReady =
    spec?.kind === "active" && option.toLevel === SKILL_VARIANT_LEVEL;
  return {
    ...base,
    name: variant?.variant.name ?? name,
    key: `upgrade:${skillId}`,
    levels: `Cấp ${option.toLevel - 1} → ${option.toLevel}`,
    badge: variantReady ? "Lv4 · Chọn biến thể" : null,
    details: spec
      ? upgradeDetails(spec, option.toLevel - 1, variant?.variant.id)
      : [],
  };
}

export function levelUpVm(
  hero: HeroState,
  options: readonly LevelUpOption[],
): LevelUpVm {
  const choosingVariant = options.every((option) => option.kind === "variant");
  return {
    level: hero.level,
    title: choosingVariant ? "Chọn biến thể Lv4" : "Thăng cấp!",
    cards: options.map((option) => levelUpCard(hero, option)),
  };
}
