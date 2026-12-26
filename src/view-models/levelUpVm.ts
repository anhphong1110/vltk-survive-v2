import type { HeroState } from "../contracts/hero.ts";
import type { LevelUpOption } from "../contracts/run.ts";
import {
  SKILL_VARIANT_LEVEL,
  type SkillId,
  type SkillTag,
} from "../contracts/skills.ts";
import type { SkillDelivery } from "../data/schema/skillDelivery.ts";
import type { SkillEffect, SkillSpec } from "../data/schema/skills.ts";
import {
  TAG_NAMES,
  skillGlyph,
  skillName,
  skillSpec,
  variantLetter,
  variantSpec,
} from "./labels.ts";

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

const percent = (value: number): string => `${Math.round(value * 100)}%`;

function tagNames(tags: readonly SkillTag[]): string[] {
  return tags.map((tag) => TAG_NAMES[tag]);
}

export function skillDamage(spec: SkillSpec, level: number): number {
  return (
    Math.round((spec.baseDamage + spec.damagePerLevel * (level - 1)) * 10) / 10
  );
}

function deliveryText(delivery: SkillDelivery): string {
  switch (delivery.kind) {
    case "chain":
      return `Nảy ${delivery.targets} lượt, tối đa ${delivery.maxHitsPerTarget} đòn/mục tiêu`;
    case "nova":
      return `${delivery.pulses} nhịp nổ, bán kính ${delivery.radius}`;
    case "zone":
      return `Vùng ${delivery.radius}, kéo dài ${delivery.durationSeconds}s`;
    case "strike":
      return `${delivery.strikes} tia sét, bán kính ${delivery.radius}`;
    case "orbit":
      return `${delivery.blades} kiếm bay quanh`;
    case "cone":
      return `${delivery.hits} nhát quét, tầm ${delivery.radius}`;
    case "projectile":
      return `${delivery.projectiles} đạn, xuyên ${delivery.pierce}`;
    case "boomerang":
      return `${delivery.projectiles} phi đao hồi toàn`;
    case "dash":
      return `${delivery.passes} lượt lướt xuyên`;
  }
}

function effectText(effect: SkillEffect): string {
  switch (effect.kind) {
    case "stun":
      return `Choáng ${effect.seconds}s`;
    case "slow":
      return `Làm chậm còn ${percent(effect.speedMultiplier)}`;
    case "pull":
      return "Kéo địch về tâm";
    case "execute":
      return `Kết liễu khi máu dưới ${percent(effect.hpRatio)}`;
    case "groundFire":
      return "Để lại vùng lửa";
    case "explosion":
      return "Phát nổ lan";
    default:
      return "Hiệu ứng đặc biệt";
  }
}

function buffDetails(spec: SkillSpec, level: number): string[] {
  if (spec.kind !== "buff") return [];
  const steps = level - 1;
  const { modifiers, modifiersPerLevel: per } = spec;
  const lines: [string, number][] = [
    ["Sát thương", modifiers.damagePct + per.damagePct * steps],
    ["Tốc đánh", modifiers.attackSpeedPct + per.attackSpeedPct * steps],
    ["Tốc chạy", modifiers.moveSpeedPct + per.moveSpeedPct * steps],
    [
      "Giảm sát thương nhận",
      modifiers.damageReductionPct + per.damageReductionPct * steps,
    ],
  ];
  const details = lines
    .filter(([, value]) => value > 0)
    .map(([label, value]) => `${label} +${percent(value)}`);
  if (spec.shieldMaxHpPct > 0) {
    details.push(`Khiên ${percent(spec.shieldMaxHpPct)} máu tối đa`);
  }
  details.push(`Kéo dài ${spec.durationSeconds}s`);
  return details;
}

export function skillDetails(spec: SkillSpec, level: number): string[] {
  const details = [`Hồi chiêu ${spec.cooldownSeconds}s`];
  if (spec.kind === "buff") return [...buffDetails(spec, level), ...details];
  return [
    deliveryText(spec.delivery),
    ...spec.effects.map(effectText),
    `Sát thương ${skillDamage(spec, level)}`,
    ...details,
  ];
}

function upgradeDetails(spec: SkillSpec, fromLevel: number): string[] {
  if (spec.kind === "buff") return buffDetails(spec, fromLevel + 1);
  return [
    `Sát thương ${skillDamage(spec, fromLevel)} → ${skillDamage(spec, fromLevel + 1)}`,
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
    ? [
        deliveryText(found.variant.delivery),
        ...found.variant.effects.map(effectText),
        `Sát thương ${Math.round(skillDamage(found.spec, SKILL_VARIANT_LEVEL) * found.variant.damageMultiplier * 10) / 10}`,
      ]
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
    details: spec ? upgradeDetails(spec, option.toLevel - 1) : [],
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
