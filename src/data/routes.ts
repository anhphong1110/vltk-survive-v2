import { HEAL_AT_REST } from "../contracts/hero.ts";
import type { GemTier } from "../contracts/gear.ts";
import type { RouteNodeType } from "../contracts/routes.ts";
import type { DensityMorphology } from "../contracts/waves.ts";
import type {
  RewardOutcome,
  RouteBranchSpec,
  RouteSpec,
} from "./schema/routes.ts";

const ENHANCE: RewardOutcome = { kind: "enhanceLowestSlot", levels: 1 };
const REST: RewardOutcome = { kind: "heal", maxHpPct: HEAL_AT_REST };

function gold(budgetPct: number): RewardOutcome {
  return { kind: "gold", budgetPct };
}

function gem(tier: GemTier): RewardOutcome {
  return { kind: "gem", tier, count: 1 };
}

function branch(
  name: string,
  morphology: DensityMorphology,
  nodeTypes: readonly RouteNodeType[],
  rewards: readonly RewardOutcome[],
): RouteBranchSpec {
  return { name, morphology, nodeTypes, rewards };
}

export const ROUTE_SPECS: readonly RouteSpec[] = [
  {
    afterWave: 2,
    branches: [
      branch("Trúc Kính", "swarm", ["gold", "forge"], [gold(0.25), ENHANCE]),
      branch("Sơn Trại Tiền Đồn", "elite", ["event", "rest"], [REST]),
    ],
  },
  {
    afterWave: 5,
    branches: [
      branch("Quan Đạo", "standard", ["gold", "rest"], [gold(0.4), REST]),
      branch("Hẻm Đèn Tắt", "elite", ["gem", "event"], [gem(1)]),
    ],
  },
  {
    afterWave: 10,
    branches: [
      branch("Chợ Đêm", "swarm", ["gold", "event"], [gold(0.25)]),
      branch("Võ Quán Cũ", "elite", ["forge", "rest"], [ENHANCE, REST]),
    ],
  },
  {
    afterWave: 15,
    branches: [
      branch("Đèo Tuyết", "standard", ["forge", "event"], [ENHANCE]),
      branch("Hang Băng", "elite", ["gem", "rest"], [gem(2), REST]),
    ],
  },
  {
    afterWave: 20,
    branches: [
      branch("Bãi Lang", "swarm", ["gold", "forge"], [gold(0.25), ENHANCE]),
      branch("Cổng Ma Điện", "elite", ["gem", "event"], [gem(2)]),
    ],
  },
  {
    afterWave: 25,
    branches: [
      branch("Hành Lang Dung Nham", "standard", ["event", "rest"], [REST]),
      branch("Điện Vô Diện", "elite", ["gem", "gold"], [gem(3), gold(0.25)]),
    ],
  },
];

export function routeSpecAfter(wave: number): RouteSpec | undefined {
  return ROUTE_SPECS.find((spec) => spec.afterWave === wave);
}
