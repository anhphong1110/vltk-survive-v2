import type { PotionId } from "../../contracts/economy.ts";
import { EVENT_SPECS_BY_ID } from "../../data/events.ts";
import { POTION_CATALOG } from "../../data/gear/potions.ts";
import type {
  EventChoiceSpec,
  RewardOutcome,
} from "../../data/schema/routes.ts";
import {
  canResolveEvent,
  eventCosts,
  isDeclineChoice,
  type EventCosts,
} from "../../rules/events.ts";
import {
  budgetGold,
  healAmount,
  lowestEnhanceSlot,
  weaponRarityAt,
} from "../../rules/rewards.ts";
import type { Run } from "../../sim/run.ts";
import { rarityVm, SLOT_LABELS } from "../gearLabels.ts";
import { vitalsVm, type VitalsVm } from "./vitalsVm.ts";

const LOW_HP_RATIO = 0.25;

export interface HpCostVm {
  readonly remaining: number;
  readonly ratio: number;
  readonly danger: boolean;
}

export interface EventOptionVm {
  readonly index: number;
  readonly label: string;
  readonly goldCost: number;
  readonly losses: readonly string[];
  readonly gains: readonly string[];
  readonly hpCost: HpCostVm | null;
  readonly blocked: string | null;
}

export interface EventOfferVm extends VitalsVm {
  readonly kind: "offer";
  readonly title: string;
  readonly description: readonly string[];
  readonly restFollows: boolean;
  readonly options: readonly EventOptionVm[];
  readonly declineIndex: number;
}

function potionName(id: PotionId): string {
  return POTION_CATALOG.find((potion) => potion.id === id)!.name;
}

function gainText(run: Run, gain: RewardOutcome): string {
  switch (gain.kind) {
    case "gold":
      return `${budgetGold(gain.budgetPct, run.wave)} vàng`;
    case "heal": {
      const { hp } = run.hero;
      if (gain.fullHpMaxHpBonus !== undefined && hp >= run.maxHp) {
        return `${gain.fullHpMaxHpBonus} Max HP vĩnh viễn (đã đầy máu)`;
      }
      const amount = Math.round(healAmount(hp, run.maxHp, gain.maxHpPct));
      return `${amount} HP hồi phục (${Math.round(gain.maxHpPct * 100)}% Max HP)`;
    }
    case "levelUp":
      return `${gain.count} cấp (chọn chiêu)`;
    case "gear":
      return `1 món ${rarityVm(gain.rarity).tag}`;
    case "zoneTieredWeapon":
      return `1 món ${rarityVm(weaponRarityAt(gain, run.wave)).tag} · Vũ khí`;
    case "gem":
      return `${gain.count} ngọc Bậc ${gain.tier} (hành ngẫu nhiên)`;
    case "potion":
      return `${gain.count} ${potionName(gain.potionId)}`;
    case "randomManual":
      return "1 Bí Kíp ngẫu nhiên · cấp ngay";
    case "enhanceLowestSlot": {
      const slot = lowestEnhanceSlot({
        slotEnhance: run.inventory.slotEnhance,
        wave: run.wave,
      });
      const target = slot === null ? "thấp nhất" : SLOT_LABELS[slot];
      return `${gain.levels} cường hóa ô ${target}`;
    }
  }
}

function lossTexts(choice: EventChoiceSpec, costs: EventCosts): string[] {
  const hpPct = choice.costs.reduce(
    (total, cost) => total + (cost.kind === "hp" ? cost.maxHpPct : 0),
    0,
  );
  return [
    ...(costs.gold > 0 ? [`${costs.gold} vàng`] : []),
    ...(costs.hp > 0
      ? [`${costs.hp} HP (${Math.round(hpPct * 100)}% Max HP)`]
      : []),
  ];
}

function hpCostVm(run: Run, cost: number): HpCostVm | null {
  if (cost === 0) return null;
  const remaining = Math.max(0, run.hero.hp - cost);
  const ratio = remaining / run.maxHp;
  return {
    remaining: Math.ceil(remaining),
    ratio,
    danger: ratio < LOW_HP_RATIO,
  };
}

function blockedText(
  choice: EventChoiceSpec,
  reason: string,
  goldCost: number,
): string {
  const potion = choice.gains.some((gain) => gain.kind === "potion");
  switch (reason) {
    case "notEnoughHp":
      return "Không đủ HP (cần còn ≥1 HP)";
    case "notEnoughGold":
      return `Thiếu vàng (cần ${goldCost}g)`;
    case "noEligibleReward":
      return "Không còn Bí Kíp phù hợp";
    case "zoneLocked":
      return "Đan Dược đã chạm trần vùng";
    default:
      return potion
        ? "Đan Dược đã đạt tối đa"
        : "Mọi ô đã đạt trần cường hóa vùng";
  }
}

export function eventVm(run: Run): EventOfferVm | null {
  const offer = run.journey.eventOffer;
  if (offer === null) return null;
  const spec = EVENT_SPECS_BY_ID[offer.eventId];
  const state = run.state();
  const context = { maxHp: run.maxHp };
  const options = spec.choices.flatMap((choice, index) => {
    if (isDeclineChoice(choice)) return [];
    const costs = eventCosts(choice, run.wave, context);
    const check = canResolveEvent(state, index, context);
    return [
      {
        index,
        label: choice.label,
        goldCost: costs.gold,
        losses: lossTexts(choice, costs),
        gains: choice.gains.map((gain) => gainText(run, gain)),
        hpCost: hpCostVm(run, costs.hp),
        blocked: check.ok
          ? null
          : blockedText(choice, check.reason, costs.gold),
      },
    ];
  });
  return {
    ...vitalsVm(run),
    kind: "offer",
    title: spec.name,
    description: spec.description.split("\n"),
    restFollows: run.journey.pendingRest,
    options,
    declineIndex: spec.choices.findIndex(isDeclineChoice),
  };
}
