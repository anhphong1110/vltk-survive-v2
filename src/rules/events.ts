import type { CommandRejection } from "../contracts/commands.ts";
import { STAT_SHOP_CAPS } from "../contracts/economy.ts";
import type { RunPhase, RunState, GoldSink } from "../contracts/run.ts";
import { EVENT_SPECS, EVENT_SPECS_BY_ID } from "../data/events.ts";
import type { EventChoiceSpec, EventSpec } from "../data/schema/routes.ts";
import {
  perform,
  phaseRefusal,
  refuse,
  spendGold,
  type ActionCheck,
  type ActionResult,
} from "./actions.ts";
import { rollEvent } from "./loot.ts";
import {
  applyRewards,
  budgetGold,
  rewardAvailable,
  type JourneyContext,
} from "./rewards.ts";
import { pickUniform } from "./shopStock.ts";

function eventSink(choice: EventChoiceSpec): GoldSink {
  switch (choice.gains[0]?.kind) {
    case "gear":
    case "zoneTieredWeapon":
      return "gear";
    case "gem":
      return "gem";
    case "potion":
      return "potion";
    case "enhanceLowestSlot":
      return "enhance";
    default:
      return "event";
  }
}

export function nextAfterEvent(
  state: Pick<RunState, "pendingRest">,
): Extract<RunPhase, "rest" | "shop"> {
  return state.pendingRest ? "rest" : "shop";
}

export function eligibleEvents(state: RunState): readonly EventSpec[] {
  return EVENT_SPECS.filter(
    (spec) =>
      spec.firstWave <= state.wave && !state.seenEvents.includes(spec.id),
  );
}

export function offerEvent(state: RunState): RunState {
  const pool = eligibleEvents(state);
  if (pool.length === 0) return { ...state, phase: nextAfterEvent(state) };
  const rolled = rollEvent(state, (rng) => pickUniform(rng, pool));
  const { id, choices } = rolled.value;
  return {
    ...rolled.state,
    phase: "event",
    eventOffer: { eventId: id, optionCount: choices.length },
    seenEvents: [...state.seenEvents, id],
  };
}

export interface EventCosts {
  readonly gold: number;
  readonly hp: number;
}

export function eventCosts(
  choice: EventChoiceSpec,
  wave: number,
  { maxHp }: JourneyContext,
): EventCosts {
  let gold = 0;
  let hp = 0;
  for (const cost of choice.costs) {
    if (cost.kind === "hp") hp += Math.round(cost.maxHpPct * maxHp);
    else {
      const amount = budgetGold(cost.budgetPct, wave);
      gold += Math.min(cost.goldCap ?? Number.POSITIVE_INFINITY, amount);
    }
  }
  return { gold, hp };
}

export function isDeclineChoice(choice: EventChoiceSpec): boolean {
  return choice.costs.length === 0 && choice.gains.length === 0;
}

function rewardRefusal(
  state: RunState,
  choice: EventChoiceSpec,
  context: JourneyContext,
): CommandRejection | null {
  const blocked = choice.gains.find(
    (gain) => !rewardAvailable(state, gain, context),
  );
  if (blocked === undefined) return null;
  switch (blocked.kind) {
    case "potion": {
      const { potionId } = blocked;
      const maxed = state.potions[potionId] >= STAT_SHOP_CAPS[potionId];
      return maxed ? "capReached" : "zoneLocked";
    }
    case "randomManual":
    case "levelUp":
      return "noEligibleReward";
    default:
      return "capReached";
  }
}

export function choiceRefusals(
  state: RunState,
  choice: EventChoiceSpec,
  context: JourneyContext,
): readonly CommandRejection[] {
  const costs = eventCosts(choice, state.wave, context);
  const lethal = costs.hp > 0 && state.hero.hp - costs.hp < 1;
  const reward = rewardRefusal(state, choice, context);
  return [
    ...(lethal ? ["notEnoughHp" as const] : []),
    ...(state.gold < costs.gold ? ["notEnoughGold" as const] : []),
    ...(reward === null ? [] : [reward]),
  ];
}

export function eventChoiceAt(
  state: RunState,
  optionIndex: number,
): EventChoiceSpec | undefined {
  const offer = state.eventOffer;
  if (offer === null) return undefined;
  return EVENT_SPECS_BY_ID[offer.eventId].choices[optionIndex];
}

export function canResolveEvent(
  state: RunState,
  optionIndex: number,
  context: JourneyContext,
): ActionCheck<{ choice: EventChoiceSpec; hpCost: number }> {
  const blocked = phaseRefusal(state, ["event"]);
  if (blocked) return blocked;
  const choice = eventChoiceAt(state, optionIndex);
  if (choice === undefined) return refuse("invalidTarget");
  const costs = eventCosts(choice, state.wave, context);
  const [refusal] = choiceRefusals(state, choice, context);
  if (refusal !== undefined) return refuse(refusal, costs.gold);
  return { ok: true, cost: costs.gold, choice, hpCost: costs.hp };
}

export function resolveEvent(
  state: RunState,
  optionIndex: number,
  context: JourneyContext,
): ActionResult {
  const check = canResolveEvent(state, optionIndex, context);
  return perform(
    state,
    "resolveEvent",
    check,
    ({ cost, choice, hpCost }) => {
      const eventId = state.eventOffer!.eventId;
      const paid = spendGold(state, cost, "event", eventSink(choice));
      const hero = { ...state.hero, hp: state.hero.hp - hpCost };
      const rewarded = applyRewards(
        { ...paid.state, hero },
        choice.gains,
        context,
      );
      return {
        state: {
          ...rewarded.state,
          eventOffer: null,
          phase: nextAfterEvent(state),
        },
        events: [
          ...(cost > 0 ? paid.events : []),
          ...rewarded.events,
          { type: "eventResolved", eventId, optionIndex },
        ],
      };
    },
  );
}

export function declineEvent(state: RunState): ActionResult {
  const offer = state.eventOffer;
  const check: ActionCheck =
    phaseRefusal(state, ["event"]) ??
    (offer === null ? refuse("invalidTarget") : { ok: true, cost: 0 });
  return perform(state, "declineEvent", check, () => ({
    state: { ...state, eventOffer: null, phase: nextAfterEvent(state) },
    events: [
      { type: "eventResolved", eventId: offer!.eventId, optionIndex: null },
    ],
  }));
}
