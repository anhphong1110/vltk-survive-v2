import {
  DENSITY_MORPHOLOGIES,
  HEAL_AT_REST,
  LEGENDARY_MIN_WAVE,
  ROUTE_FORKS,
  ROUTE_NODE_TYPES,
  type EventId,
  type GearRarity,
  type GearSlot,
  type GemTier,
  type PotionId,
  type RouteBranch,
  type RouteNodeType,
} from "../../contracts/index.ts";
import { childPath, type Report } from "./issues.ts";
import {
  eventRule,
  gemTierRule,
  potionRule,
  rarityRule,
  slotRule,
  waveRule,
} from "./references.ts";
import {
  arrayOf,
  byKind,
  fraction,
  integerBetween,
  nullable,
  object,
  oneOf,
  optional,
  positive,
  positiveUpTo,
  refine,
  reportDuplicates,
  text,
  toListValidator,
  toValidator,
  uniquePool,
} from "./rules.ts";

export type EventCost =
  | {
      readonly kind: "gold";
      readonly budgetPct: number;
      readonly goldCap?: number;
    }
  | { readonly kind: "hp"; readonly maxHpPct: number };

export type RewardOutcome =
  | {
      readonly kind: "gold";
      readonly budgetPct: number;
      readonly maxGold?: number;
    }
  | {
      readonly kind: "heal";
      readonly maxHpPct: number;
      readonly fullHpMaxHpBonus?: number;
    }
  | { readonly kind: "levelUp"; readonly count: number }
  | {
      readonly kind: "gear";
      readonly rarity: GearRarity;
      readonly slot: GearSlot | null;
    }
  | {
      readonly kind: "zoneTieredWeapon";
      readonly earlyRarity: GearRarity;
      readonly lateRarity: GearRarity;
    }
  | { readonly kind: "gem"; readonly tier: GemTier; readonly count: number }
  | {
      readonly kind: "potion";
      readonly potionId: PotionId;
      readonly count: number;
    }
  | { readonly kind: "randomManual" }
  | { readonly kind: "enhanceLowestSlot"; readonly levels: number };

export interface EventChoiceSpec {
  readonly id: string;
  readonly label: string;
  readonly costs: readonly EventCost[];
  readonly gains: readonly RewardOutcome[];
}

export interface EventSpec {
  readonly id: EventId;
  readonly name: string;
  readonly description: string;
  readonly firstWave: number;
  readonly choices: readonly EventChoiceSpec[];
}

export interface RouteBranchSpec extends RouteBranch {
  readonly name: string;
  readonly rewards: readonly RewardOutcome[];
}

export interface RouteSpec {
  readonly afterWave: number;
  readonly branches: readonly RouteBranchSpec[];
}

const MIN_EVENT_CHOICES = 2;
const MAX_EVENT_CHOICES = 4;
const BRANCHES_PER_FORK = 2;

const costRule = byKind<EventCost>({
  gold: { budgetPct: positiveUpTo(1.5), goldCap: optional(positive) },
  hp: { maxHpPct: positiveUpTo(0.6) },
});

export const rewardOutcomeRule = byKind<RewardOutcome>({
  gold: { budgetPct: positiveUpTo(1.5), maxGold: optional(positive) },
  heal: { maxHpPct: fraction, fullHpMaxHpBonus: optional(positive) },
  levelUp: { count: integerBetween(1, 2) },
  gear: { rarity: rarityRule, slot: nullable(slotRule) },
  zoneTieredWeapon: { earlyRarity: rarityRule, lateRarity: rarityRule },
  gem: { tier: gemTierRule, count: integerBetween(1, 2) },
  potion: { potionId: potionRule, count: integerBetween(1, 2) },
  randomManual: {},
  enhanceLowestSlot: { levels: integerBetween(1, 2) },
});

const choiceRule = refine(
  object<EventChoiceSpec>({
    id: text,
    label: text,
    costs: arrayOf(costRule),
    gains: arrayOf(rewardOutcomeRule),
  }),
  (choice, path, report) => {
    if (choice.costs.length > 0 && choice.gains.length === 0) {
      report(childPath(path, "gains"), "emptyPool", "a cost needs a gain");
    }
  },
);

function isDecline(choice: EventChoiceSpec): boolean {
  return choice.costs.length === 0 && choice.gains.length === 0;
}

function inspectChoices(event: EventSpec, path: string, report: Report): void {
  const choicesPath = childPath(path, "choices");
  const { length } = event.choices;
  if (length < MIN_EVENT_CHOICES || length > MAX_EVENT_CHOICES) {
    report(
      choicesPath,
      "invalidCount",
      `expected ${MIN_EVENT_CHOICES}..${MAX_EVENT_CHOICES} choices`,
    );
  }
  if (event.choices.filter(isDecline).length !== 1) {
    report(choicesPath, "missingContent", "exactly one choice must decline");
  }
  reportDuplicates(
    event.choices,
    (choice) => choice.id,
    (index) => childPath(childPath(choicesPath, index), "id"),
    report,
  );
}

function inspectLegendaryRewards(
  event: EventSpec,
  path: string,
  report: Report,
): void {
  if (event.firstWave >= LEGENDARY_MIN_WAVE) return;
  const offersLegendary = event.choices.some((choice) =>
    choice.gains.some(
      (gain) => gain.kind === "gear" && gain.rarity === "legendary",
    ),
  );
  if (offersLegendary) {
    report(
      childPath(path, "firstWave"),
      "outOfRange",
      `legendary rewards start at wave ${LEGENDARY_MIN_WAVE}`,
    );
  }
}

export const eventSpecRule = refine(
  object<EventSpec>({
    id: eventRule,
    name: text,
    description: text,
    firstWave: waveRule,
    choices: arrayOf(choiceRule),
  }),
  inspectChoices,
  inspectLegendaryRewards,
);

const NODE_REWARDS: Readonly<
  Record<RouteNodeType, RewardOutcome["kind"] | null>
> = {
  gold: "gold",
  forge: "enhanceLowestSlot",
  gem: "gem",
  rest: "heal",
  event: null,
};

const branchRule = refine(
  object<RouteBranchSpec>({
    name: text,
    morphology: oneOf(DENSITY_MORPHOLOGIES),
    nodeTypes: uniquePool(oneOf(ROUTE_NODE_TYPES)),
    rewards: arrayOf(rewardOutcomeRule),
  }),
  (branch, path, report) => {
    const rewardsPath = childPath(path, "rewards");
    const expected = branch.nodeTypes
      .map((node) => NODE_REWARDS[node])
      .filter((kind) => kind !== null)
      .sort();
    const actual = branch.rewards.map((reward) => reward.kind).sort();
    if (expected.join() !== actual.join()) {
      report(
        rewardsPath,
        "contractMismatch",
        `nodes grant ${expected.join(", ") || "nothing"}`,
      );
    }
    branch.rewards.forEach((reward, index) => {
      if (reward.kind !== "heal" || reward.maxHpPct === HEAL_AT_REST) return;
      report(
        childPath(rewardsPath, index),
        "contractMismatch",
        `rest heals ${HEAL_AT_REST}`,
      );
    });
  },
);

export const routeRule = refine(
  object<RouteSpec>({
    afterWave: oneOf(
      ROUTE_FORKS.map((fork) => fork.afterWave),
      "outOfRange",
    ),
    branches: arrayOf(branchRule),
  }),
  (route, path, report) => {
    const branchesPath = childPath(path, "branches");
    if (route.branches.length !== BRANCHES_PER_FORK) {
      report(branchesPath, "invalidCount", "a fork has 2 branches");
    }
    reportDuplicates(
      route.branches,
      (branch) => branch.morphology,
      (index) => childPath(childPath(branchesPath, index), "morphology"),
      report,
      "duplicateValue",
    );
  },
);

export const validateEventSpec = toValidator(eventSpecRule);
export const validateEventSpecs = toListValidator(eventSpecRule, "id");
export const validateRouteSpec = toValidator(routeRule);
export const validateRouteSpecs = toListValidator(routeRule, "afterWave");
