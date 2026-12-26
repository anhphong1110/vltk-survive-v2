import type { GearSlot, LegendaryEffectId } from "../contracts/gear.ts";
import type { HeroState } from "../contracts/hero.ts";
import type { RunInventory } from "../contracts/run.ts";
import type {
  LearnedActiveSkill,
  SkillId,
  SkillTag,
} from "../contracts/skills.ts";
import { LEGENDARY_SPECS_BY_ID } from "../data/gear/legendaries.ts";
import type { LegendaryEffectSpec, LegendaryTrigger } from "../data/schema.ts";
import { equippedLegendaryEffects } from "../rules/gearInventory.ts";
import { percentText } from "./gearLabels.ts";
import {
  SKILL_CATALOG,
  TAG_NAMES,
  skillElement,
  skillGlyph,
} from "./labels.ts";
import { activeForm, skillDamage } from "./skillText.ts";

export interface AffectedSkillVm {
  readonly skillId: SkillId | null;
  readonly name: string;
  readonly glyph: string;
  readonly elementId: string;
  readonly learned: boolean;
}

export interface LegendaryBlockVm {
  readonly effectId: LegendaryEffectId;
  readonly name: string;
  readonly skills: readonly AffectedSkillVm[];
  readonly before: string;
  readonly after: string;
  readonly condition: string;
  readonly cooldown: string;
}

export interface LegendaryBadgeVm {
  readonly effectId: LegendaryEffectId;
  readonly name: string;
  readonly glyph: string;
  readonly slot: GearSlot;
  readonly summary: string;
}

const BEFORE_TEXT: Readonly<Record<LegendaryEffectId, string>> = {
  canLongVan: "Mục tiêu đầu tiên chỉ nhận đòn gốc.",
  doanHonDao: "Chí mạng chỉ tăng sát thương của đòn đó.",
  giapVayDong: "Vỡ khiên hay mất nhiều máu không kích hoạt gì.",
  huyetTamY: "Máu hút dư bị mất.",
  muLongHac: "Sau khi lướt, chiêu kế nhắm và đánh như thường.",
  voAnhQuan: "Đứng yên không có thưởng.",
  ungCuoiGio: "Lướt xuyên nguy hiểm chỉ để né.",
  hanBangLy: "Di chuyển không để lại vệt.",
  ngocBoiSongNgu: "Kích buff chỉ nhận hiệu ứng buff.",
  amDuongBoi: "Đổi hành hay đổi kiểu chiêu không được thưởng.",
};

const NON_SKILL_TARGETS: Partial<Record<LegendaryEffectId, string>> = {
  huyetTamY: "Hút máu (nhân vật)",
  ungCuoiGio: "Lướt (nhân vật)",
  hanBangLy: "Di chuyển (nhân vật)",
};

type TriggerText = (spec: LegendaryEffectSpec) => string;

function tagList(tags: readonly SkillTag[]): string {
  return tags.map((tag) => TAG_NAMES[tag]).join(", ");
}

const TRIGGER_TEXT: Readonly<Record<LegendaryTrigger, TriggerText>> = {
  skillHit: (spec) => `Khi chiêu ${tagList(spec.triggerTags)} trúng địch`,
  crit: (spec) => `Khi chí mạng bằng ${tagList(spec.triggerTags)}`,
  shieldBreakOrBurst: (spec) =>
    spec.id === "giapVayDong"
      ? `Khiên vỡ hoặc mất hơn ${percentText(spec.params.hpLossPct)} máu trong ${spec.params.windowSeconds}s`
      : "Khiên vỡ hoặc mất nhiều máu",
  excessLifeSteal: () => "Khi hút máu vượt máu tối đa",
  dashEnd: () => "Khi kết thúc lướt",
  standStill: (spec) =>
    spec.id === "voAnhQuan"
      ? `Đứng yên hơn ${spec.params.stillSeconds}s, chiêu ${tagList(spec.triggerTags)}`
      : "Đứng yên",
  dashThroughDanger: () => "Khi lướt xuyên đạn hoặc vùng cảnh báo",
  moveAndKill: () => "Khi di chuyển và hạ quái trong vệt",
  buffCast: () => "Khi kích hoạt buff",
  alternate: () => "Khi luân phiên hành hoặc 2 kiểu chiêu",
};

function skillTags(learned: LearnedActiveSkill): readonly SkillTag[] {
  const variant = learned.variantId
    ? SKILL_CATALOG.variant(learned.variantId)?.variant
    : undefined;
  return variant?.tags ?? SKILL_CATALOG.spec(learned.skillId)?.tags ?? [];
}

function skillPower(learned: LearnedActiveSkill): number {
  const spec = SKILL_CATALOG.spec(learned.skillId);
  if (spec === undefined) return 0;
  const form = activeForm(spec, learned.variantId ?? undefined);
  return skillDamage(spec, learned.level, form?.damageMultiplier);
}

function strongestSkill(hero: HeroState): SkillId[] {
  const [best] = [...hero.activeSkills].sort(
    (a, b) => skillPower(b) - skillPower(a),
  );
  return best ? [best.skillId] : [];
}

function defenseBuffs(hero: HeroState): SkillId[] {
  return hero.buffSkills
    .filter(({ skillId }) => {
      const spec = SKILL_CATALOG.spec(skillId);
      return spec?.kind === "buff" && spec.role === "defense";
    })
    .map(({ skillId }) => skillId);
}

export function modifiedSkills(
  effectId: LegendaryEffectId,
  hero: HeroState,
): SkillId[] {
  const { triggerTags } = LEGENDARY_SPECS_BY_ID[effectId];
  const actives = hero.activeSkills.map(({ skillId }) => skillId);
  switch (effectId) {
    case "canLongVan":
    case "doanHonDao":
    case "voAnhQuan":
      return hero.activeSkills
        .filter((skill) =>
          skillTags(skill).some((tag) => triggerTags.includes(tag)),
        )
        .map(({ skillId }) => skillId);
    case "muLongHac":
    case "amDuongBoi":
      return actives;
    case "ngocBoiSongNgu":
      return [
        ...actives.slice(0, 1),
        ...hero.buffSkills.map(({ skillId }) => skillId),
      ];
    case "giapVayDong":
      return [...strongestSkill(hero), ...defenseBuffs(hero)];
    case "huyetTamY":
    case "ungCuoiGio":
    case "hanBangLy":
      return [];
  }
}

function affectedSkill(skillId: SkillId, learned: boolean): AffectedSkillVm {
  const name = SKILL_CATALOG.name(skillId);
  return {
    skillId,
    name,
    glyph: skillGlyph(name),
    elementId: SKILL_CATALOG.spec(skillId)?.element ?? skillElement(skillId),
    learned,
  };
}

function affectedSkills(
  effectId: LegendaryEffectId,
  hero: HeroState,
): AffectedSkillVm[] {
  const learned = modifiedSkills(effectId, hero);
  if (learned.length > 0) return learned.map((id) => affectedSkill(id, true));
  const target = NON_SKILL_TARGETS[effectId];
  if (target !== undefined) {
    return [
      {
        skillId: null,
        name: target,
        glyph: skillGlyph(target),
        elementId: "kim",
        learned: true,
      },
    ];
  }
  return [
    {
      skillId: null,
      name: "Chưa có chiêu phù hợp",
      glyph: "?",
      elementId: "kim",
      learned: false,
    },
  ];
}

export function legendaryBlock(
  effectId: LegendaryEffectId,
  hero: HeroState,
): LegendaryBlockVm {
  const spec: LegendaryEffectSpec = LEGENDARY_SPECS_BY_ID[effectId];
  return {
    effectId,
    name: spec.name,
    skills: affectedSkills(effectId, hero),
    before: BEFORE_TEXT[effectId],
    after: spec.mechanic,
    condition: TRIGGER_TEXT[spec.trigger](spec),
    cooldown:
      spec.cooldownSeconds > 0
        ? `Hồi ${spec.cooldownSeconds}s`
        : "Không hồi chiêu",
  };
}

export function legendaryBadges(inventory: RunInventory): LegendaryBadgeVm[] {
  return [...equippedLegendaryEffects(inventory)].map((effectId) => {
    const { name, slot, mechanic } = LEGENDARY_SPECS_BY_ID[effectId];
    return {
      effectId,
      name,
      glyph: skillGlyph(name),
      slot,
      summary: mechanic,
    };
  });
}

export class LegendaryMemo {
  badges: readonly LegendaryBadgeVm[] = [];
  seals: ReadonlyMap<SkillId, string> = new Map();
  private hero: HeroState | null = null;
  private inventory: RunInventory | null = null;

  update(hero: HeroState, inventory: RunInventory): void {
    if (hero === this.hero && inventory === this.inventory) return;
    this.hero = hero;
    this.inventory = inventory;
    this.badges = legendaryBadges(inventory);
    this.seals = legendarySeals(hero, inventory);
  }
}

export function legendarySeals(
  hero: HeroState,
  inventory: RunInventory,
): ReadonlyMap<SkillId, string> {
  const names = new Map<SkillId, string[]>();
  for (const { effectId, name } of legendaryBadges(inventory)) {
    for (const skillId of modifiedSkills(effectId, hero)) {
      names.set(skillId, [...(names.get(skillId) ?? []), name]);
    }
  }
  return new Map(
    [...names].map(([skillId, list]) => [skillId, list.join(", ")]),
  );
}
