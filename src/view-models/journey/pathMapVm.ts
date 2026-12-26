import {
  ROUTE_FORKS,
  type RouteBranchIndex,
} from "../../contracts/routes.ts";
import type { DensityMorphology } from "../../contracts/waves.ts";
import { routeSpecAfter } from "../../data/routes.ts";
import type {
  RewardOutcome,
  RouteBranchSpec,
} from "../../data/schema/routes.ts";
import {
  budgetGold,
  lowestEnhanceSlot,
  restHeal,
} from "../../rules/rewards.ts";
import type { Run } from "../../sim/run.ts";
import { SLOT_LABELS } from "../gearLabels.ts";
import { vitalsVm, type VitalsVm } from "./vitalsVm.ts";

export type NodeIconId =
  | "gold"
  | "forge"
  | "gem"
  | "event"
  | "rest"
  | DensityMorphology
  | "boss";

export interface RewardPreviewVm {
  readonly icon: NodeIconId;
  readonly text: string;
}

export interface BranchVm {
  readonly index: RouteBranchIndex;
  readonly name: string;
  readonly morphology: {
    readonly icon: DensityMorphology;
    readonly label: string;
  };
  readonly rewards: readonly RewardPreviewVm[];
}

export interface PathMapVm extends VitalsVm {
  readonly waves: string;
  readonly destination: string;
  readonly branches: readonly BranchVm[];
}

const MORPHOLOGY_LABELS: Readonly<Record<DensityMorphology, string>> = {
  swarm: "Đàn",
  standard: "Chuẩn",
  elite: "Tinh Anh",
};

function rewardPreview(run: Run, reward: RewardOutcome): string | null {
  switch (reward.kind) {
    case "gold":
      return `+${budgetGold(reward.budgetPct, run.wave)} vàng`;
    case "gem":
      return `${reward.count} ngọc Bậc ${reward.tier}`;
    case "enhanceLowestSlot": {
      const slot = lowestEnhanceSlot({
        slotEnhance: run.inventory.slotEnhance,
        wave: run.wave,
      });
      return slot === null
        ? "Mọi ô đã đạt trần cường hóa vùng"
        : `+${reward.levels} cường hóa ô ${SLOT_LABELS[slot]}`;
    }
    case "heal": {
      const amount = restHeal(run.hero.hp, run.maxHp);
      const percent = Math.round(reward.maxHpPct * 100);
      return run.hero.hp >= run.maxHp
        ? "Đã đầy máu · chọn Tĩnh tọa +5% Max HP"
        : `Hồi +${percent}% HP (+${Math.round(amount)} HP)`;
    }
    default:
      return null;
  }
}

const REWARD_ICONS: Partial<Record<RewardOutcome["kind"], NodeIconId>> = {
  gold: "gold",
  gem: "gem",
  enhanceLowestSlot: "forge",
  heal: "rest",
};

function rewardPreviews(
  run: Run,
  { rewards, nodeTypes }: RouteBranchSpec,
): RewardPreviewVm[] {
  const previews = rewards.flatMap((reward) => {
    const icon = REWARD_ICONS[reward.kind];
    const text = rewardPreview(run, reward);
    return icon === undefined || text === null ? [] : [{ icon, text }];
  });
  if (!nodeTypes.includes("event")) return previews;
  return [...previews, { icon: "event", text: "1 Biến cố ?" }];
}

export function pathMapVm(run: Run): PathMapVm | null {
  const offer = run.journey.routeOffer;
  const spec = offer && routeSpecAfter(offer.afterWave);
  const fork = ROUTE_FORKS.find((entry) => entry.afterWave === offer?.afterWave);
  if (!spec || !fork) return null;
  return {
    ...vitalsVm(run),
    waves: `M${fork.firstWave}–${fork.lastWave}`,
    destination: `Trùm M${fork.bossWave}`,
    branches: spec.branches.map((branch, index) => ({
      index: index as RouteBranchIndex,
      name: branch.name,
      morphology: {
        icon: branch.morphology,
        label: MORPHOLOGY_LABELS[branch.morphology],
      },
      rewards: rewardPreviews(run, branch),
    })),
  };
}
