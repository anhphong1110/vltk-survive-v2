import { GEAR_RARITIES } from "../../contracts/gear.ts";
import { GEM_TIER_SPECS } from "../../contracts/economy.ts";
import type { RunState, ShopOffer } from "../../contracts/run.ts";
import { gemStat } from "../../data/gear/aggregate.ts";
import { GEM_SPECS } from "../../data/gear/gems.ts";
import { isEquipped } from "../../rules/gearInventory.ts";
import {
  canBuyShopOffer,
  canSellGear,
  gearResaleValue,
  legendaryShopLock,
} from "../../rules/shop.ts";
import {
  elementVm,
  rarityVm,
  statText,
  type ElementVm,
  type RarityVm,
} from "../shared/gearLabels.ts";
import { itemDetail, type ItemDetailVm } from "../inventory/itemVm.ts";
import { priceVm, type PriceVm } from "../shared/priceVm.ts";

export interface ShopGearCardVm {
  readonly kind: "gear";
  readonly index: number;
  readonly item: ItemDetailVm;
  readonly sold: boolean;
  readonly buy: PriceVm;
}

export interface ShopGemCardVm {
  readonly kind: "gem";
  readonly index: number;
  readonly name: string;
  readonly element: ElementVm;
  readonly tier: number;
  readonly effect: string;
  readonly sold: boolean;
  readonly buy: PriceVm;
}

export interface ShopLockedCardVm {
  readonly kind: "locked";
  readonly rarity: RarityVm;
  readonly reason: string;
  readonly resale: number;
}

export type ShopCardVm = ShopGearCardVm | ShopGemCardVm | ShopLockedCardVm;

export interface SellEntryVm {
  readonly item: ItemDetailVm;
  readonly refund: number;
  readonly blocked: string | null;
  readonly warning: string | null;
}

export function gemLabel(gemId: RunState["gems"][number]) {
  const [element, tier] = gemId.split("-");
  const spec = GEM_SPECS.find((entry) => entry.element === element)!;
  const line = gemStat(gemId);
  return {
    name: `${spec.name} bậc ${tier}`,
    element: elementVm(spec.element),
    tier: Number(tier),
    effect: line ? statText(line) : "",
  };
}

function offerCard(
  state: RunState,
  offer: ShopOffer,
  index: number,
): ShopCardVm {
  const check = canBuyShopOffer(state, index);
  if (offer.kind === "gear") {
    const buy = priceVm(check, state.gold, {
      zoneLocked: `Mở từ Ải ${legendaryShopLock(state.wave).minWave}`,
    });
    const item = itemDetail(offer.gear, {
      inventory: state,
      hero: state.hero,
      wave: state.wave,
    });
    return { kind: "gear", index, item, sold: offer.sold, buy };
  }
  const label = gemLabel(offer.gemId);
  const spec = GEM_TIER_SPECS[label.tier as keyof typeof GEM_TIER_SPECS];
  const buy = priceVm(check, state.gold, {
    zoneLocked: `Ngọc bậc ${label.tier} mở ở vùng ${spec.minZone}`,
  });
  return { kind: "gem", index, ...label, sold: offer.sold, buy };
}

function lockedCards(state: RunState): ShopLockedCardVm[] {
  const lock = legendaryShopLock(state.wave);
  if (!lock.locked) return [];
  const rarity = GEAR_RARITIES[GEAR_RARITIES.length - 1]!;
  return [
    {
      kind: "locked",
      rarity: rarityVm(rarity),
      reason: `Mở từ Ải ${lock.minWave}`,
      resale: gearResaleValue(rarity),
    },
  ];
}

export function shopCards(state: RunState): ShopCardVm[] {
  const offers = state.shop?.offers ?? [];
  return [
    ...offers.map((offer, index) => offerCard(state, offer, index)),
    ...lockedCards(state),
  ];
}

export function sellEntries(state: RunState): SellEntryVm[] {
  return state.gear
    .filter((item) => !isEquipped(state, item.instanceId))
    .map((item) => {
      const check = canSellGear(state, item.instanceId);
      const lost = check.ok ? check.lostGems.length : 0;
      return {
        item: itemDetail(item, {
          inventory: state,
          hero: state.hero,
          wave: state.wave,
        }),
        refund: gearResaleValue(item),
        blocked: priceVm(check, state.gold).blocked,
        warning: lost > 0 ? `Mất ${lost} ngọc đang khảm` : null,
      };
    });
}
