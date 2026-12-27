import {
  MEDITATE_MAX_HP_PCT,
  ROUTE_FORKS,
  type RouteBranchIndex,
  type RouteOffer,
} from "../../contracts/routes.ts";
import type { DensityMorphology } from "../../contracts/waves.ts";
import { routeSpecAfter } from "../../data/routes.ts";
import type {
  RewardOutcome,
  RouteBranchSpec,
  RouteSpec,
} from "../../data/schema/routes.ts";
import {
  isFullHp,
  lowestEnhanceSlot,
  restHeal,
  rewardGoldAmount,
} from "../../rules/rewards.ts";
import type { Run } from "../../sim/run.ts";
import { percentText, SLOT_LABELS } from "../shared/gearLabels.ts";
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

function healPreview(run: Run, pct: number, afterEvent: boolean): string {
  const heal = `Hồi +${percentText(pct)} HP`;
  if (!isFullHp(run.hero.hp, run.maxHp)) {
    const amount = Math.round(restHeal(run.hero.hp, run.maxHp));
    return `${heal} (+${amount} HP)`;
  }
  const meditate = `Tĩnh tọa +${percentText(MEDITATE_MAX_HP_PCT)} Max HP`;
  return afterEvent
    ? `${heal} (hoặc ${meditate})`
    : `Đã đầy máu · chọn ${meditate}`;
}

function rewardPreview(
  run: Run,
  reward: RewardOutcome,
  afterEvent: boolean,
): string | null {
  switch (reward.kind) {
    case "gold":
      return `+${rewardGoldAmount(reward, run.wave)} vàng`;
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
    case "heal":
      return healPreview(run, reward.maxHpPct, afterEvent);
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
  const afterEvent = nodeTypes.includes("event");
  const previews = rewards.flatMap((reward) => {
    const icon = REWARD_ICONS[reward.kind];
    const text = rewardPreview(run, reward, afterEvent);
    return icon === undefined || text === null ? [] : [{ icon, text }];
  });
  if (!afterEvent) return previews;
  return [...previews, { icon: "event", text: "1 Biến cố ?" }];
}

function displayOrder(
  offer: RouteOffer,
  spec: RouteSpec,
): readonly RouteBranchIndex[] {
  const swapped = offer.branches[0].morphology === spec.branches[1]?.morphology;
  return swapped ? [1, 0] : [0, 1];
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
    branches: displayOrder(offer, spec).map((index) => {
      const branch = spec.branches[index]!;
      return {
        index,
        name: branch.name,
        morphology: {
          icon: branch.morphology,
          label: MORPHOLOGY_LABELS[branch.morphology],
        },
        rewards: rewardPreviews(run, branch),
      };
    }),
  };
}
