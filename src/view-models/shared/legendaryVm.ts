import type { GearSlot, LegendaryEffectId } from "../../contracts/gear.ts";
import type { HeroState } from "../../contracts/hero.ts";
import type { RunInventory } from "../../contracts/run.ts";
import type {
  LearnedActiveSkill,
  SkillId,
  SkillTag,
} from "../../contracts/skills.ts";
import {
  LEGENDARY_SKILL_SCOPES,
  LEGENDARY_SPECS_BY_ID,
} from "../../data/gear/legendaries.ts";
import type { LegendaryEffectSpec, LegendaryTrigger } from "../../data/schema.ts";
import { equippedLegendaryEffects } from "../../rules/gearInventory.ts";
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
  readonly triggered: boolean;
}

export const LEGENDARY_PULSE_SECONDS = 1;

export interface CastClock {
  readonly elapsedSeconds: number;
  readonly hero: {
    readonly skillCooldownSeconds: ArrayLike<number>;
    readonly buffCooldownSeconds: ArrayLike<number>;
  };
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

const NEUTRAL_ACCENT = "legendary";

const NON_SKILL_TARGETS: Partial<Record<LegendaryEffectId, string>> = {
  huyetTamY: "Hút máu (nhân vật)",
  ungCuoiGio: "Lướt (nhân vật)",
  hanBangLy: "Di chuyển (nhân vật)",
};

function withParams<Params>(
  { params }: { readonly params: Params },
  text: (params: Params) => string,
): string {
  return text(params);
}

const SPECS = LEGENDARY_SPECS_BY_ID;

const AFTER_TEXT: Readonly<Record<LegendaryEffectId, string>> = {
  canLongVan: withParams(
    SPECS.canLongVan,
    (p) =>
      `Mục tiêu trúng đầu tiên nhận thêm ${p.extraHits} đòn, mỗi đòn ${percentText(p.damagePct)} sát thương.`,
  ),
  doanHonDao: withParams(
    SPECS.doanHonDao,
    (p) =>
      `Chí mạng nạp ${p.charges} lần: chiêu kế +${percentText(p.armorPenBonus)} phá giáp, gây chảy máu ${percentText(p.bleedDamagePct)} sát thương đòn trong ${p.bleedSeconds}s.`,
  ),
  giapVayDong: withParams(
    SPECS.giapVayDong,
    (p) =>
      `Phát nova ${p.novaRadius} su gây ${percentText(p.novaDamagePct)} sát thương chiêu mạnh nhất, hồi ${percentText(p.buffCooldownRefundPct)} thời gian hồi buff thủ.`,
  ),
  huyetTamY: withParams(
    SPECS.huyetTamY,
    (p) =>
      `+${percentText(p.lifeStealPct)} hút máu; máu hút dư thành Khiên Huyết, tối đa ${percentText(p.shieldMaxHpPct)} máu trong ${p.shieldSeconds}s.`,
  ),
  muLongHac: withParams(
    SPECS.muLongHac,
    (p) =>
      `Trong ${p.windowSeconds}s sau khi lướt, chiêu kế +${percentText(p.rangePct)} tầm và nhắm Tinh Anh hoặc Trùm.`,
  ),
  voAnhQuan: withParams(
    SPECS.voAnhQuan,
    (p) =>
      `Đứng yên quá ${p.stillSeconds}s thì chiêu kế nổ phụ ${percentText(p.damagePct)} sát thương.`,
  ),
  ungCuoiGio: withParams(
    SPECS.ungCuoiGio,
    (p) =>
      `Lướt xuyên nguy hiểm (${p.graceSeconds}s cuối) hồi ${percentText(p.dashCooldownRefundPct)} lướt, +${percentText(p.attackSpeedPct)} tốc đánh trong ${p.hasteSeconds}s.`,
  ),
  hanBangLy: withParams(
    SPECS.hanBangLy,
    (p) =>
      `Vệt chạy ${p.trailRadius} su trong ${p.trailSeconds}s làm chậm ${percentText(1 - p.speedMultiplier)}; quái chết trong vệt nổ ${p.burstRadius} su, ${percentText(p.burstDamagePct)} sát thương.`,
  ),
  ngocBoiSongNgu: withParams(
    SPECS.ngocBoiSongNgu,
    (p) =>
      `Kích buff thì thi triển miễn phí chiêu ô 1: ${percentText(p.damagePct)} sát thương, +${percentText(p.radiusPct)} bán kính.`,
  ),
  amDuongBoi: withParams(
    SPECS.amDuongBoi,
    (p) =>
      `Luân phiên hành hoặc kiểu chiêu: +${percentText(p.damagePct)} sát thương kèm hiệu ứng hành vũ khí.`,
  ),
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
  switch (LEGENDARY_SKILL_SCOPES[effectId]) {
    case "triggerTags":
      return hero.activeSkills
        .filter((skill) =>
          skillTags(skill).some((tag) => triggerTags.includes(tag)),
        )
        .map(({ skillId }) => skillId);
    case "allActives":
      return actives;
    case "firstActiveAndBuffs":
      return [
        ...actives.slice(0, 1),
        ...hero.buffSkills.map(({ skillId }) => skillId),
      ];
    case "strongestActiveAndDefense":
      return [...strongestSkill(hero), ...defenseBuffs(hero)];
    case "character":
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
        elementId: NEUTRAL_ACCENT,
        learned: true,
      },
    ];
  }
  return [
    {
      skillId: null,
      name: "Chưa có chiêu phù hợp",
      glyph: "?",
      elementId: NEUTRAL_ACCENT,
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
    after: AFTER_TEXT[effectId],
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
      triggered: false,
    };
  });
}

export class LegendaryMemo {
  badges: readonly LegendaryBadgeVm[] = [];
  seals: ReadonlyMap<SkillId, string> = new Map();
  private hero: HeroState | null = null;
  private inventory: RunInventory | null = null;
  private badgeSkills: readonly (readonly SkillId[])[] = [];
  private readonly cooldowns = new Map<SkillId, number>();
  private readonly firedAt = new Map<SkillId, number>();
  #seconds = 0;

  update(hero: HeroState, inventory: RunInventory, clock: CastClock): void {
    this.refresh(hero, inventory);
    if (clock.elapsedSeconds < this.#seconds) {
      this.cooldowns.clear();
      this.firedAt.clear();
    }
    this.#seconds = clock.elapsedSeconds;
    this.observe(hero.activeSkills, clock.hero.skillCooldownSeconds);
    this.observe(hero.buffSkills, clock.hero.buffCooldownSeconds);
    this.pulse();
  }

  private refresh(hero: HeroState, inventory: RunInventory): void {
    if (hero === this.hero && inventory === this.inventory) return;
    this.hero = hero;
    this.inventory = inventory;
    this.badges = legendaryBadges(inventory);
    this.seals = legendarySeals(hero, inventory);
    this.badgeSkills = this.badges.map(({ effectId }) =>
      modifiedSkills(effectId, hero),
    );
  }

  private observe(
    learned: readonly { readonly skillId: SkillId }[],
    cooldowns: ArrayLike<number>,
  ): void {
    for (let index = 0; index < learned.length; index += 1) {
      const { skillId } = learned[index]!;
      const cooldown = cooldowns[index] ?? 0;
      const previous = this.cooldowns.get(skillId);
      if (previous !== undefined && cooldown > previous) {
        this.firedAt.set(skillId, this.#seconds);
      }
      this.cooldowns.set(skillId, cooldown);
    }
  }

  private firedRecently(skillId: SkillId): boolean {
    const at = this.firedAt.get(skillId);
    return at !== undefined && this.#seconds - at < LEGENDARY_PULSE_SECONDS;
  }

  private pulse(): void {
    const triggered = this.badgeSkills.map((skills) =>
      skills.some((skillId) => this.firedRecently(skillId)),
    );
    if (this.badges.every((badge, i) => badge.triggered === triggered[i])) {
      return;
    }
    this.badges = this.badges.map((badge, i) => ({
      ...badge,
      triggered: triggered[i]!,
    }));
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
