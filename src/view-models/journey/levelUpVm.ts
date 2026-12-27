import type { ElementId } from "../../contracts/elements.ts";
import type { HeroState } from "../../contracts/hero.ts";
import type { LevelUpOption, RunInventory } from "../../contracts/run.ts";
import {
  SECT_SPECS,
  SKILL_VARIANT_LEVEL,
  type SkillId,
  type SkillTag,
  type SkillVariantId,
} from "../../contracts/skills.ts";
import type { SkillSpec } from "../../data/schema/skills.ts";
import { applyLevelUp } from "../../sim/run/levelUp.ts";
import {
  SKILL_CATALOG,
  TAG_NAMES,
  skillElement,
  skillGlyph,
  variantLetter,
  type SkillCatalog,
} from "../shared/labels.ts";
import { legendarySeals } from "../shared/legendaryVm.ts";
import {
  activeForm,
  buffUpgradeDetails,
  formDetails,
  skillDamage,
  skillDetails,
  type DetailLineVm,
} from "../shared/skillText.ts";

export interface LevelUpCardVm {
  readonly key: string;
  readonly kind: LevelUpOption["kind"];
  readonly elementId: ElementId;
  readonly name: string;
  readonly glyph: string;
  readonly levels: string;
  readonly badge: string | null;
  readonly tags: readonly string[];
  readonly details: readonly DetailLineVm[];
  readonly legendary: string | null;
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
): DetailLineVm[] {
  if (spec.kind === "buff") {
    return buffUpgradeDetails(spec, fromLevel, fromLevel + 1);
  }
  const multiplier = activeForm(spec, variantId)?.damageMultiplier;
  return [
    {
      text: `Sát thương ${skillDamage(spec, fromLevel, multiplier)} → ${skillDamage(spec, fromLevel + 1, multiplier)}`,
    },
  ];
}

function currentVariant(
  hero: HeroState,
  skillId: SkillId,
  catalog: SkillCatalog,
) {
  const learned = hero.activeSkills.find((skill) => skill.skillId === skillId);
  return learned?.variantId ? catalog.variant(learned.variantId) : null;
}

function variantCard(
  hero: HeroState,
  option: Extract<LevelUpOption, { kind: "variant" }>,
  catalog: SkillCatalog,
): Omit<LevelUpCardVm, "legendary"> {
  const found = catalog.variant(option.variantId);
  const letter = variantLetter(option.variantId);
  const name = found?.variant.name ?? option.variantId;
  const details = found
    ? formDetails(found.spec, SKILL_VARIANT_LEVEL, option.variantId)
    : [];
  return {
    key: option.variantId,
    kind: "variant",
    elementId: found?.spec.element ?? SECT_SPECS[hero.sectId].element,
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
  catalog: SkillCatalog = SKILL_CATALOG,
  inventory?: RunInventory,
): LevelUpCardVm {
  return {
    ...cardFor(hero, option, catalog),
    legendary: inventory
      ? legendaryNote(hero, option, catalog, inventory)
      : null,
  };
}

function legendaryNote(
  hero: HeroState,
  option: LevelUpOption,
  catalog: SkillCatalog,
  inventory: RunInventory,
): string | null {
  const skillId =
    option.kind === "variant"
      ? catalog.variant(option.variantId)?.spec.id
      : option.skillId;
  if (skillId === undefined) return null;
  const next = option.kind === "upgrade" ? hero : applyLevelUp(hero, option);
  const names = legendarySeals(next, inventory).get(skillId);
  return names === undefined ? null : `Bị đổi bởi ${names}`;
}

function cardFor(
  hero: HeroState,
  option: LevelUpOption,
  catalog: SkillCatalog,
): Omit<LevelUpCardVm, "legendary"> {
  if (option.kind === "variant") return variantCard(hero, option, catalog);
  const { skillId } = option;
  const spec = catalog.spec(skillId);
  const name = catalog.name(skillId);
  const variant = currentVariant(hero, skillId, catalog);
  const tags = tagNames(variant?.variant.tags ?? spec?.tags ?? []);
  const base = {
    kind: option.kind,
    elementId: spec?.element ?? skillElement(skillId),
    glyph: skillGlyph(name),
    name,
    tags,
  };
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
  inventory?: RunInventory,
): LevelUpVm {
  const choosingVariant = options.every((option) => option.kind === "variant");
  return {
    level: hero.level,
    title: choosingVariant ? "Chọn biến thể Lv4" : "Thăng cấp!",
    cards: options.map((option) =>
      levelUpCard(hero, option, SKILL_CATALOG, inventory),
    ),
  };
}
