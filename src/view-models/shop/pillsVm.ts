import {
  POTION_COST_GROWTH,
  POTIONS,
  type PotionId,
} from "../../contracts/economy.ts";
import type { RunState } from "../../contracts/run.ts";
import { POTION_CATALOG } from "../../data/gear/potions.ts";
import { canBuyPotion, potionShopInfo } from "../../rules/shop.ts";
import {
  percentText,
  STAT_LABELS,
  statTotal,
  statValue,
} from "../shared/gearLabels.ts";
import { priceVm, type PriceVm } from "../shared/priceVm.ts";
import { statSources, sumStats } from "../inventory/statsVm.ts";

export interface PillCardVm {
  readonly potionId: PotionId;
  readonly name: string;
  readonly effect: string;
  readonly statLabel: string;
  readonly before: string;
  readonly after: string | null;
  readonly bought: string;
  readonly priceGrowth: string;
  readonly buy: PriceVm;
}

const PRICE_GROWTH_TEXT = `+${percentText(POTION_COST_GROWTH - 1)} mỗi lần`;

function statTotals(state: RunState) {
  return sumStats(statSources(state).flatMap((source) => source.lines));
}

function withPotion(state: RunState, potionId: PotionId): RunState {
  const count = state.potions[potionId] + 1;
  return { ...state, potions: { ...state.potions, [potionId]: count } };
}

function pillCard(state: RunState, potionId: PotionId): PillCardVm {
  const { name, bonus } = POTION_CATALOG.find(({ id }) => id === potionId)!;
  const info = potionShopInfo(state, potionId);
  const { stat, value } = bonus;
  const capped = info.owned >= info.hardCap;
  const after = capped
    ? null
    : statTotal(stat, statTotals(withPotion(state, potionId))[stat]);
  return {
    potionId,
    name,
    effect: `${statValue(stat, value)} ${STAT_LABELS[stat]} mỗi viên`,
    statLabel: STAT_LABELS[stat],
    before: statTotal(stat, statTotals(state)[stat]),
    after,
    bought: `đã mua ${info.owned} / ${info.zoneCap}`,
    priceGrowth: PRICE_GROWTH_TEXT,
    buy: priceVm(canBuyPotion(state, potionId), state.gold, {
      zoneLocked: `Đạt trần vùng này (${info.owned}/${info.zoneCap}), vùng sau mở thêm`,
      capReached: `Đã đạt trần tối đa ${info.hardCap}`,
    }),
  };
}

export function pillCards(state: RunState): PillCardVm[] {
  return POTIONS.map((potionId) => pillCard(state, potionId));
}
