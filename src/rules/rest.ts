import {
  MEDITATE_MAX_HP_PCT,
  type RestChoice,
} from "../contracts/routes.ts";
import type { RunBoons, RunState } from "../contracts/run.ts";
import {
  perform,
  phaseRefusal,
  refuse,
  type ActionCheck,
  type ActionResult,
  type Applied,
} from "./actions.ts";
import { isFullHp, restHeal, type JourneyContext } from "./rewards.ts";

export function canRest(
  state: RunState,
  choice: RestChoice,
  { maxHp }: JourneyContext,
): ActionCheck {
  const blocked = phaseRefusal(state, ["rest"]);
  if (blocked) return blocked;
  if (choice === "recover" && isFullHp(state.hero.hp, maxHp)) {
    return refuse("fullHp");
  }
  return { ok: true, cost: 0 };
}

export function meditatedBoons(boons: RunBoons): RunBoons {
  return { ...boons, maxHpPct: boons.maxHpPct + MEDITATE_MAX_HP_PCT };
}

function recover(state: RunState, { maxHp }: JourneyContext): Applied {
  const amount = restHeal(state.hero.hp, maxHp);
  return {
    state: {
      ...state,
      hero: { ...state.hero, hp: state.hero.hp + amount },
    },
    events: [{ type: "heroHealed", amount }],
  };
}

function meditate(state: RunState): Applied {
  return {
    state: { ...state, boons: meditatedBoons(state.boons) },
    events: [],
  };
}

export function takeRest(
  state: RunState,
  choice: RestChoice,
  context: JourneyContext,
): ActionResult {
  const check = canRest(state, choice, context);
  return perform(state, "takeRest", check, () => {
    const rested =
      choice === "recover" ? recover(state, context) : meditate(state);
    return {
      state: { ...rested.state, pendingRest: false, phase: "shop" },
      events: rested.events,
    };
  });
}
