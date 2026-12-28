import type { ElementId } from "../../contracts/elements.ts";
import type { HeroState } from "../../contracts/hero.ts";
import type { RunInventory, RunPhase } from "../../contracts/run.ts";
import {
  MAX_ACTIVE_SKILL_SLOTS,
  MAX_BUFF_SKILL_SLOTS,
  MAX_SKILL_LEVEL,
  SECT_SPECS,
  SKILL_BRANCH_IDS,
  SKILL_TIER_UNLOCK_POINTS,
  type LearnedActiveSkill,
  type LearnedBuffSkill,
  type SkillBranchId,
  type SkillId,
  type SkillTier,
  type SkillTreeNodeSpec,
} from "../../contracts/skills.ts";
import { SKILL_TREES } from "../../data/skills/skillTree.ts";
import {
  branchPoints,
  canInvestSkill,
  isTierUnlocked,
  learnedSkills,
  needsVariantChoice,
  softGuidanceHint,
  type SkillGuidanceHint,
} from "../../rules/skillTree.ts";
import {
  SECT_NAMES,
  skillGlyph,
  skillName,
  variantLetter,
} from "../shared/labels.ts";
import { legendarySeals } from "../shared/legendaryVm.ts";
import { skillDetailVm, type SkillDetailVm } from "./skillDetailVm.ts";
import {
  SLOT_KEYS,
  type SkillBadgeVm,
  type SkillKind,
  type SkillNodeState,
  type SkillNodeVm,
} from "./skillNodeVm.ts";

export type { SkillBadgeVm, SkillKind, SkillNodeState, SkillNodeVm };

export const BRANCH_NAMES: Readonly<Record<SkillBranchId, string>> = {
  docTon: "Độc Tôn",
  thienQuan: "Thiên Quân",
  hoPhap: "Hộ Pháp",
};

const BRANCH_ROLES: Readonly<Record<SkillBranchId, string>> = {
  docTon: "Phá Trùm",
  thienQuan: "Dọn Đàn",
  hoPhap: "Sinh tồn",
};

const GUIDANCE: Readonly<Record<SkillGuidanceHint, string>> = {
  focusOneSkill:
    "Gợi ý: chưa có chiêu nào Cấp 3. Dồn điểm cho 1 chiêu chủ lực.",
  unlockVariant:
    "Gợi ý: chưa mở nhánh Lv4. Đưa 1 chiêu chủ động lên Cấp 4.",
};

const RETURN_LABELS: Partial<Record<RunPhase, string>> = {
  pathMap: "Quay lại bản đồ",
  shop: "Quay lại Tiệm",
  forge: "Quay lại Lò Rèn",
};

export interface SkillBranchVm {
  readonly id: SkillBranchId;
  readonly name: string;
  readonly role: string;
  readonly points: number;
  readonly nodes: readonly SkillNodeVm[];
}

export interface SkillTierVm {
  readonly tier: SkillTier;
  readonly threshold: number;
  readonly label: string;
}

export interface SkillSlotTargetVm {
  readonly index: number;
  readonly kind: SkillKind;
  readonly key: string;
  readonly skill: SkillBadgeVm | null;
}

export interface SkillTreeVm {
  readonly sectName: string;
  readonly elementId: ElementId;
  readonly level: number;
  readonly points: number;
  readonly tiers: readonly SkillTierVm[];
  readonly branches: readonly SkillBranchVm[];
  readonly slots: readonly SkillSlotTargetVm[];
  readonly reserve: readonly SkillBadgeVm[];
  readonly details: ReadonlyMap<SkillId, SkillDetailVm>;
  readonly guidance: string | null;
  readonly returnLabel: string;
}

export interface SkillTreeSource {
  readonly hero: HeroState;
  readonly phase: RunPhase;
  readonly inventory: RunInventory;
  isSkillAvailable(skillId: SkillId): boolean;
}

type Learned = LearnedActiveSkill | LearnedBuffSkill;

function variantOf(skill: Learned | undefined): "A" | "B" | null {
  if (!skill || !("variantId" in skill) || skill.variantId === null) {
    return null;
  }
  return variantLetter(skill.variantId);
}

function badgeOf(
  skillId: SkillId,
  kind: SkillKind,
  learned: Learned | undefined,
): SkillBadgeVm {
  const name = skillName(skillId);
  return {
    skillId,
    kind,
    name,
    glyph: skillGlyph(name),
    level: learned?.level ?? 0,
    variant: variantOf(learned),
  };
}

function slotOf(hero: HeroState, skillId: SkillId): string | null {
  const active = hero.activeSkills.findIndex((s) => s.skillId === skillId);
  if (active >= 0) return SLOT_KEYS.active[active]!;
  const buff = hero.buffSkills.findIndex((s) => s.skillId === skillId);
  return buff >= 0 ? SLOT_KEYS.buff[buff]! : null;
}

function stateOf(
  points: number,
  level: number,
  open: boolean,
): SkillNodeState {
  if (level >= MAX_SKILL_LEVEL) return "maxed";
  if (!open) return "locked";
  if (level === 0) return "unlockable";
  return points > 0 ? "upgradeable" : "equipped";
}

interface LockVm {
  readonly lockReason: string | null;
  readonly lockProgress: string | null;
}

function lockOf(
  hero: HeroState,
  node: SkillTreeNodeSpec,
  level: number,
  available: boolean,
): LockVm {
  if (level >= MAX_SKILL_LEVEL) {
    return { lockReason: null, lockProgress: null };
  }
  if (!available) {
    return { lockReason: "Chiêu chưa mở trong bản này", lockProgress: null };
  }
  if (isTierUnlocked(hero, node.tier, node.branch)) {
    return { lockReason: null, lockProgress: null };
  }
  const threshold = SKILL_TIER_UNLOCK_POINTS[node.tier];
  const points = branchPoints(hero, node.branch);
  const need = `Cần ${threshold}đ nhánh ${BRANCH_NAMES[node.branch]}`;
  return {
    lockReason:
      level === 0
        ? `${need} (đang ${points}đ)`
        : `Đã học từ trước nhưng chưa đủ mốc tầng ${node.tier}: ${need} để cộng tiếp (đang ${points}đ)`,
    lockProgress: `${points}/${threshold}đ`,
  };
}

function statusText(node: Omit<SkillNodeVm, "label">): string {
  const level = `cấp ${node.level}/${MAX_SKILL_LEVEL}`;
  if (node.state === "maxed") return `đạt cấp tối đa ${level.slice(4)}`;
  if (node.state === "locked") {
    const reason = `đang khóa, ${node.lockReason}`;
    return node.level === 0 ? reason : `${level}, ${reason}`;
  }
  if (node.variantReady) return "sẵn sàng chọn nhánh cấp 4";
  const action = node.canInvest ? ", có thể cộng điểm" : "";
  return node.level === 0 ? `chưa học${action}` : `${level}${action}`;
}

function labelOf(node: Omit<SkillNodeVm, "label">): string {
  const kind = node.kind === "buff" ? "chiêu buff" : "chiêu chủ động";
  const place = node.slot
    ? `, đang ở ô ${node.slot}`
    : node.reserve
      ? ", dự bị"
      : "";
  return `${node.name}, ${kind}, ${statusText(node)}${place}`;
}

function nodeVm(
  source: SkillTreeSource,
  node: SkillTreeNodeSpec,
  learned: Learned | undefined,
  legendary: string | null,
): SkillNodeVm {
  const { hero } = source;
  const { skillId } = node;
  const level = learned?.level ?? 0;
  const available = source.isSkillAvailable(skillId);
  const open = available && isTierUnlocked(hero, node.tier, node.branch);
  const variantChoice = needsVariantChoice(hero, skillId);
  const canInvest =
    available &&
    canInvestSkill(hero, skillId, variantChoice ? "a" : undefined);
  const slot = slotOf(hero, skillId);
  const vm = {
    ...badgeOf(skillId, node.kind, learned),
    ...lockOf(hero, node, level, available),
    branch: node.branch,
    tier: node.tier,
    state: stateOf(hero.unspentSkillPoints, level, open),
    slot,
    reserve: level > 0 && slot === null,
    canInvest,
    variantReady: canInvest && variantChoice,
    legendary,
  };
  return { ...vm, label: labelOf(vm) };
}

function slotsOf(
  hero: HeroState,
  kind: SkillKind,
  count: number,
): SkillSlotTargetVm[] {
  const equipped = kind === "active" ? hero.activeSkills : hero.buffSkills;
  return Array.from({ length: count }, (_, index) => {
    const skill = equipped[index];
    return {
      index,
      kind,
      key: SLOT_KEYS[kind][index]!,
      skill: skill ? badgeOf(skill.skillId, kind, skill) : null,
    };
  });
}

function reserveOf(hero: HeroState): SkillBadgeVm[] {
  return [
    ...(hero.reserveActiveSkills ?? []).map((skill) =>
      badgeOf(skill.skillId, "active", skill),
    ),
    ...(hero.reserveBuffSkills ?? []).map((skill) =>
      badgeOf(skill.skillId, "buff", skill),
    ),
  ];
}

export function skillTreeVm(source: SkillTreeSource): SkillTreeVm {
  const { hero } = source;
  const learned = new Map(
    learnedSkills(hero).map((skill) => [skill.skillId, skill]),
  );
  const seals = legendarySeals(hero, source.inventory);
  const nodes = SKILL_TREES[hero.sectId].map((node) =>
    nodeVm(
      source,
      node,
      learned.get(node.skillId),
      seals.get(node.skillId) ?? null,
    ),
  );
  const branches = SKILL_BRANCH_IDS.map((id) => ({
    id,
    name: BRANCH_NAMES[id],
    role: BRANCH_ROLES[id],
    points: branchPoints(hero, id),
    nodes: nodes
      .filter((node) => node.branch === id)
      .sort((a, b) => a.tier - b.tier),
  }));
  const hint = softGuidanceHint(hero);
  return {
    sectName: SECT_NAMES[hero.sectId],
    elementId: SECT_SPECS[hero.sectId].element,
    level: hero.level,
    points: hero.unspentSkillPoints,
    tiers: ([1, 2, 3, 4] as const).map((tier) => {
      const threshold = SKILL_TIER_UNLOCK_POINTS[tier];
      const need = threshold === 0 ? "Mở" : `${threshold}đ`;
      return { tier, threshold, label: `T${tier} (${need})` };
    }),
    branches,
    slots: [
      ...slotsOf(hero, "active", MAX_ACTIVE_SKILL_SLOTS),
      ...slotsOf(hero, "buff", MAX_BUFF_SKILL_SLOTS),
    ],
    reserve: reserveOf(hero),
    details: new Map(
      nodes.map((node) => [node.skillId, skillDetailVm(hero, node)]),
    ),
    guidance: hint === null ? null : GUIDANCE[hint],
    returnLabel: RETURN_LABELS[source.phase] ?? "Đóng",
  };
}
