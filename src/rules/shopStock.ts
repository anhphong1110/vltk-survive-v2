import {
  createRng,
  ELEMENTS,
  GEAR_PRICES,
  GEAR_RARITIES,
  gemId,
  GEM_TIER_SPECS,
  GEM_TIERS,
  LEGENDARY_MIN_WAVE,
  RARITY_SPECS,
  ZONES,
  zoneOfWave,
  type CommandRejection,
  type GearDefId,
  type GearInstanceId,
  type GearRarity,
  type LegendaryEffectId,
  type RelicId,
  type Rng,
  type RngState,
  type RunState,
  type ShopOffer,
  type ZoneId,
} from "../contracts/index.ts";
import type { GearTemplateSpec } from "../data/schema.ts";
import { socketCount } from "./economy.ts";
import {
  DROPPABLE_TEMPLATES,
  equippedLegendaryEffects,
} from "./gearInventory.ts";
import { relicPrice } from "./shopPricing.ts";

export const SHOP_GEAR_OFFER_COUNT = 4;
export const SHOP_GEM_OFFER_COUNT = 2;

export function rarityDropRates(
  zone: ZoneId,
): Readonly<Record<GearRarity, number>> {
  const progress = (zone - ZONES[0]) / (ZONES.length - 1);
  return Object.fromEntries(
    GEAR_RARITIES.map((rarity) => {
      const { firstZoneDropRate: first, lastZoneDropRate: last } =
        RARITY_SPECS[rarity];
      return [rarity, first + (last - first) * progress];
    }),
  ) as Record<GearRarity, number>;
}

export interface LegendaryShopLock {
  readonly locked: boolean;
  readonly minWave: number;
  readonly reason: CommandRejection | null;
}

export function legendaryShopLock(wave: number): LegendaryShopLock {
  const locked = wave < LEGENDARY_MIN_WAVE;
  return {
    locked,
    minWave: LEGENDARY_MIN_WAVE,
    reason: locked ? "zoneLocked" : null,
  };
}

export interface ShopStockRequest {
  readonly wave: number;
  readonly rng: RngState;
  readonly nextGearInstanceId: GearInstanceId;
  readonly relicId: RelicId | null;
  readonly equippedLegendaries: ReadonlySet<LegendaryEffectId>;
}

export interface ShopStock {
  readonly offers: readonly ShopOffer[];
  readonly rng: RngState;
  readonly nextGearInstanceId: GearInstanceId;
}

interface GearPool {
  readonly rarity: GearRarity;
  readonly weight: number;
  readonly templates: readonly GearTemplateSpec[];
}

export function pickWeighted<T>(
  rng: Rng,
  items: readonly T[],
  weightOf: (item: T) => number,
): T {
  let roll =
    rng.nextFloat() * items.reduce((sum, item) => sum + weightOf(item), 0);
  for (const item of items) {
    roll -= weightOf(item);
    if (roll < 0) return item;
  }
  return items[items.length - 1]!;
}

export function pickUniform<T>(rng: Rng, items: readonly T[]): T {
  return items[rng.nextInt(0, items.length)]!;
}

function gearPools(
  request: ShopStockRequest,
  stockedLegendaries: ReadonlySet<GearDefId>,
): readonly GearPool[] {
  const rates = rarityDropRates(zoneOfWave(request.wave));
  const { locked } = legendaryShopLock(request.wave);
  return GEAR_RARITIES.filter(
    (rarity) => !(locked && rarity === "legendary"),
  )
    .map((rarity) => ({
      rarity,
      weight: rates[rarity],
      templates: DROPPABLE_TEMPLATES.filter(
        (template) =>
          template.rarities.includes(rarity) &&
          !stockedLegendaries.has(template.defId) &&
          (template.legendaryEffectId === null ||
            !request.equippedLegendaries.has(template.legendaryEffectId)),
      ),
    }))
    .filter((pool) => pool.weight > 0 && pool.templates.length > 0);
}

export function generateShopOffers(request: ShopStockRequest): ShopStock {
  const zone = zoneOfWave(request.wave);
  const rng = createRng(request.rng);
  const stockedLegendaries = new Set<GearDefId>();
  const price = (base: number) =>
    relicPrice(base, request.relicId, "shopPricePct");
  const offers: ShopOffer[] = [];
  let instanceId = request.nextGearInstanceId;

  for (let index = 0; index < SHOP_GEAR_OFFER_COUNT; index += 1) {
    const pools = gearPools(request, stockedLegendaries);
    const { rarity, templates } = pickWeighted(rng, pools, (p) => p.weight);
    const template = pickWeighted(rng, templates, (t) => t.dropWeight);
    if (template.legendaryEffectId !== null) {
      stockedLegendaries.add(template.defId);
    }
    offers.push({
      kind: "gear",
      gear: {
        instanceId,
        defId: template.defId,
        slot: template.slot,
        rarity,
        element: pickUniform(rng, ELEMENTS),
        sockets: Array.from(
          { length: socketCount(rarity, zone) },
          () => null,
        ),
      },
      price: price(GEAR_PRICES[rarity]),
      sold: false,
    });
    instanceId += 1;
  }

  const tiers = GEM_TIERS.filter((t) => GEM_TIER_SPECS[t].minZone <= zone);
  for (let index = 0; index < SHOP_GEM_OFFER_COUNT; index += 1) {
    const element = pickUniform(rng, ELEMENTS);
    const tier = pickUniform(rng, tiers);
    offers.push({
      kind: "gem",
      gemId: gemId(element, tier),
      price: price(GEM_TIER_SPECS[tier].cost),
      sold: false,
    });
  }

  return { offers, rng: rng.snapshot(), nextGearInstanceId: instanceId };
}

export function createShopState(state: RunState, rerollCount = 0): RunState {
  const stock = generateShopOffers({
    wave: state.wave,
    rng: state.rng.shop,
    nextGearInstanceId: state.nextGearInstanceId,
    relicId: state.relicId,
    equippedLegendaries: equippedLegendaryEffects(state),
  });
  return {
    ...state,
    shop: { offers: stock.offers, rerollCount },
    nextGearInstanceId: stock.nextGearInstanceId,
    rng: { ...state.rng, shop: stock.rng },
  };
}

export function openShop(state: RunState): RunState {
  return state.shop === null ? createShopState(state) : state;
}
