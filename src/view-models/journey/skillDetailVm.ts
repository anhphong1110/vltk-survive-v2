import type { HeroState } from "../../contracts/hero.ts";
import {
  MAX_ACTIVE_SKILL_SLOTS,
  MAX_BUFF_SKILL_SLOTS,
  MAX_SKILL_LEVEL,
  SECT_SPECS,
  SKILL_VARIANT_KEYS,
  SKILL_VARIANT_LEVEL,
  type SkillVariantId,
  type SkillVariantKey,
} from "../../contracts/skills.ts";
import type { SkillSpec } from "../../data/schema/skills.ts";
import { learnedActiveSkills } from "../../rules/skillTree.ts";
import { ELEMENT_NAMES } from "../shared/gearLabels.ts";
import { TAG_NAMES, skillSpec } from "../shared/labels.ts";
import {
  buffUpgradeDetails,
  formDetails,
  skillDamage,
  skillDetails,
  type DetailLineVm,
} from "../shared/skillText.ts";
import { SLOT_KEYS, type SkillKind, type SkillNodeVm } from "./skillNodeVm.ts";

export interface SkillVariantVm {
  readonly key: SkillVariantKey;
  readonly letter: "A" | "B";
  readonly name: string;
  readonly details: readonly DetailLineVm[];
}

export interface SkillDetailVm {
  readonly node: SkillNodeVm;
  readonly meta: string;
  readonly tags: readonly string[];
  readonly heading: string;
  readonly lines: readonly DetailLineVm[];
  readonly variants: readonly SkillVariantVm[];
  readonly note: string | null;
  readonly learnNotice: string | null;
}

export function compareText(from: string, to: string): string {
  if (from === to) return to;
  const before = from.split(" ");
  const after = to.split(" ");
  const limit = Math.min(before.length, after.length);
  let head = 0;
  while (head < limit && before[head] === after[head]) head += 1;
  let tail = 0;
  while (
    tail < limit - head &&
    before[before.length - 1 - tail] === after[after.length - 1 - tail]
  ) {
    tail += 1;
  }
  const changed = (words: readonly string[]) =>
    words.slice(head, words.length - tail).join(" ");
  return [
    ...after.slice(0, head),
    `${changed(before)} → ${changed(after)}`,
    ...after.slice(after.length - tail),
  ].join(" ");
}

function variantIdOf(
  hero: HeroState,
  node: SkillNodeVm,
): SkillVariantId | undefined {
  const learned = learnedActiveSkills(hero).find(
    (skill) => skill.skillId === node.skillId,
  );
  return learned?.variantId ?? undefined;
}

function upgradeLines(
  spec: SkillSpec,
  level: number,
  variantId: SkillVariantId | undefined,
): DetailLineVm[] {
  if (spec.kind === "buff") {
    return [
      ...buffUpgradeDetails(spec, level, level + 1),
      { text: `Hồi chiêu ${spec.cooldownSeconds}s` },
    ];
  }
  const before = skillDetails(spec, level, variantId);
  return skillDetails(spec, level + 1, variantId).map((line, index) => ({
    ...line,
    text: compareText(before[index]?.text ?? line.text, line.text),
  }));
}

function preview(
  spec: SkillSpec,
  node: SkillNodeVm,
  variantId: SkillVariantId | undefined,
): Pick<SkillDetailVm, "heading" | "lines"> {
  const { level } = node;
  if (level === 0) {
    return { heading: "Khi học · Cấp 1", lines: skillDetails(spec, 1) };
  }
  if (level >= MAX_SKILL_LEVEL) {
    return {
      heading: "Cấp tối đa",
      lines: skillDetails(spec, level, variantId),
    };
  }
  if (spec.kind === "active" && level === SKILL_VARIANT_LEVEL - 1) {
    return {
      heading: "Hiện tại · Cấp 3",
      lines: skillDetails(spec, level),
    };
  }
  return {
    heading: `Cấp ${level} → Cấp ${level + 1}`,
    lines: upgradeLines(spec, level, variantId),
  };
}

function variantsOf(spec: SkillSpec, node: SkillNodeVm): SkillVariantVm[] {
  if (spec.kind !== "active" || node.level !== SKILL_VARIANT_LEVEL - 1) {
    return [];
  }
  const current = `Sát thương ${skillDamage(spec, node.level)}`;
  return SKILL_VARIANT_KEYS.flatMap((key) => {
    const variant = spec.variants.find(({ id }) => id.endsWith(`-${key}`));
    if (!variant) return [];
    const details = formDetails(spec, SKILL_VARIANT_LEVEL, variant.id);
    const damage = details.pop()!;
    return {
      key,
      letter: key === "a" ? "A" : "B",
      name: variant.name,
      details: [...details, { text: compareText(current, damage.text) }],
    };
  });
}

function metaOf(spec: SkillSpec, node: SkillNodeVm): string {
  const kind = node.kind === "buff" ? "Buff" : "Chủ động";
  const variant = node.variant ? ` · Nhánh ${node.variant}` : "";
  return `Cấp ${node.level}/${MAX_SKILL_LEVEL} · Hành ${ELEMENT_NAMES[spec.element]} · ${kind}${variant}`;
}

function noteOf(node: SkillNodeVm): string | null {
  if (node.kind === "buff") return "Buff không chia nhánh Lv4, tối đa Lv6.";
  return node.level < SKILL_VARIANT_LEVEL - 1
    ? "Cấp 4: chọn nhánh A hoặc B, không hoàn lại được."
    : null;
}

function learnNoticeOf(hero: HeroState, node: SkillNodeVm): string | null {
  if (node.level > 0) return null;
  const kind: SkillKind = node.kind;
  const equipped = kind === "active" ? hero.activeSkills : hero.buffSkills;
  const slots =
    kind === "active" ? MAX_ACTIVE_SKILL_SLOTS : MAX_BUFF_SKILL_SLOTS;
  return equipped.length < slots
    ? `Đã gắn Ô ${SLOT_KEYS[kind][equipped.length]}`
    : "Đã đầy ô: chiêu mới vào Dự bị";
}

export function skillDetailVm(
  hero: HeroState,
  node: SkillNodeVm,
): SkillDetailVm {
  const spec = skillSpec(node.skillId);
  const known = SECT_SPECS[hero.sectId];
  if (!spec) {
    return {
      node,
      meta: `Hành ${ELEMENT_NAMES[known.element]}`,
      tags: [],
      heading: "",
      lines: [],
      variants: [],
      note: null,
      learnNotice: null,
    };
  }
  const variantId = variantIdOf(hero, node);
  const variant =
    spec.kind === "active"
      ? spec.variants.find(({ id }) => id === variantId)
      : undefined;
  return {
    node,
    meta: metaOf(spec, node),
    tags: (variant?.tags ?? spec.tags).map((tag) => TAG_NAMES[tag]),
    ...preview(spec, node, variantId),
    variants: variantsOf(spec, node),
    note: noteOf(node),
    learnNotice: learnNoticeOf(hero, node),
  };
}
