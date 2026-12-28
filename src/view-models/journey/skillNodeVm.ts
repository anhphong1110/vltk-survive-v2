import type {
  SkillBranchId,
  SkillId,
  SkillTier,
  SkillTreeNodeSpec,
} from "../../contracts/skills.ts";

export type SkillNodeState =
  "locked" | "unlockable" | "upgradeable" | "maxed" | "equipped";

export type SkillKind = SkillTreeNodeSpec["kind"];

export const SLOT_KEYS: Readonly<Record<SkillKind, readonly string[]>> = {
  active: ["1", "2", "3", "4"],
  buff: ["Q", "E"],
};

export interface SkillBadgeVm {
  readonly skillId: SkillId;
  readonly kind: SkillKind;
  readonly name: string;
  readonly glyph: string;
  readonly level: number;
  readonly variant: "A" | "B" | null;
}

export interface SkillNodeVm extends SkillBadgeVm {
  readonly branch: SkillBranchId;
  readonly tier: SkillTier;
  readonly state: SkillNodeState;
  readonly slot: string | null;
  readonly reserve: boolean;
  readonly canInvest: boolean;
  readonly variantReady: boolean;
  readonly lockReason: string | null;
  readonly lockProgress: string | null;
  readonly legendary: string | null;
  readonly label: string;
}
