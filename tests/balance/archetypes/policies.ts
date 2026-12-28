import type {
  SkillBranchId,
  SkillVariantKey,
} from "../../../src/contracts/skills.ts";

export const STANDARD_ARCHETYPE_IDS = [
  "boss-focus",
  "swarm-focus",
  "survival-hybrid",
  "balanced-meta",
] as const;
export const MISBUILD_ARCHETYPE_IDS = [
  "misbuild-split",
  "misbuild-tank",
] as const;
export const ARCHETYPE_IDS = [
  ...STANDARD_ARCHETYPE_IDS,
  ...MISBUILD_ARCHETYPE_IDS,
] as const;
export type ArchetypeId = (typeof ARCHETYPE_IDS)[number];

export type BranchWeights = Readonly<Record<SkillBranchId, number>>;

export interface ArchetypePolicy {
  readonly weightsAt: (spentPoints: number) => BranchWeights;
  readonly variantFor: (branch: SkillBranchId) => SkillVariantKey;
  readonly upgrades: "focused" | "spread";
  readonly slots: "kept" | "optimized" | "swappedForBoss";
}

export const TANK_EARLY_POINTS = 15;

function fixed(docTon: number, thienQuan: number, hoPhap: number) {
  const weights: BranchWeights = { docTon, thienQuan, hoPhap };
  return () => weights;
}

const tankEarly = fixed(0.1, 0.1, 0.8);
const tankLate = fixed(0.45, 0.45, 0.1);

export const ARCHETYPE_POLICIES: Readonly<
  Record<ArchetypeId, ArchetypePolicy>
> = {
  "boss-focus": {
    weightsAt: fixed(0.65, 0.1, 0.25),
    variantFor: () => "b",
    upgrades: "focused",
    slots: "optimized",
  },
  "swarm-focus": {
    weightsAt: fixed(0.2, 0.65, 0.15),
    variantFor: () => "a",
    upgrades: "focused",
    slots: "swappedForBoss",
  },
  "survival-hybrid": {
    weightsAt: fixed(0.25, 0.25, 0.5),
    variantFor: (branch) => (branch === "docTon" ? "b" : "a"),
    upgrades: "focused",
    slots: "optimized",
  },
  "balanced-meta": {
    weightsAt: fixed(0.3, 0.55, 0.15),
    variantFor: () => "a",
    upgrades: "focused",
    slots: "swappedForBoss",
  },
  "misbuild-split": {
    weightsAt: fixed(1 / 3, 1 / 3, 1 / 3),
    variantFor: (branch) => (branch === "docTon" ? "b" : "a"),
    upgrades: "spread",
    slots: "optimized",
  },
  "misbuild-tank": {
    weightsAt: (spent) =>
      spent < TANK_EARLY_POINTS ? tankEarly() : tankLate(),
    variantFor: (branch) => (branch === "docTon" ? "b" : "a"),
    upgrades: "spread",
    slots: "optimized",
  },
};
