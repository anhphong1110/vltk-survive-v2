import { createRng, type RngState } from "../contracts/rng.ts";
import {
  ROUTE_FORKS,
  type RouteBranchIndex,
  type RouteOffer,
} from "../contracts/routes.ts";
import type { RunState } from "../contracts/run.ts";
import type { WaveMorphology } from "../contracts/waves.ts";
import { routeSpecAfter } from "../data/routes.ts";
import type { RouteBranchSpec } from "../data/schema/routes.ts";
import {
  perform,
  phaseRefusal,
  refuse,
  type ActionCheck,
  type ActionResult,
} from "./actions.ts";
import { nextAfterEvent, offerEvent } from "./events.ts";
import { applyRewards, type JourneyContext } from "./rewards.ts";

export function routeOfferAfter(wave: number): RouteOffer | null {
  const spec = routeSpecAfter(wave);
  if (spec === undefined) return null;
  const [first, second] = spec.branches.map(({ morphology, nodeTypes }) => ({
    morphology,
    nodeTypes,
  }));
  return { afterWave: wave, branches: [first!, second!] };
}

export function offerRoute(
  wave: number,
  routeState: RngState,
): { offer: RouteOffer | null; rng: RngState } {
  const offer = routeOfferAfter(wave);
  if (offer === null) return { offer, rng: routeState };
  const rng = createRng(routeState);
  const [first, second] = offer.branches;
  const swapped = rng.nextInt(0, 2) === 1;
  return {
    offer: swapped ? { ...offer, branches: [second, first] } : offer,
    rng: rng.snapshot(),
  };
}

export function routeMorphologyFor(
  choices: RunState["routeChoices"],
  wave: number,
): WaveMorphology | undefined {
  const fork = ROUTE_FORKS.find(
    ({ firstWave, lastWave }) => wave >= firstWave && wave <= lastWave,
  );
  return choices.find((choice) => choice.afterWave === fork?.afterWave)?.branch
    .morphology;
}

export function canChooseRoute(
  state: RunState,
  branchIndex: number,
): ActionCheck<{ branch: RouteBranchSpec }> {
  const blocked = phaseRefusal(state, ["pathMap"]);
  if (blocked) return blocked;
  const offer = state.routeOffer;
  const branch =
    offer && routeSpecAfter(offer.afterWave)?.branches[branchIndex];
  if (!branch) return refuse("invalidTarget");
  return { ok: true, cost: 0, branch };
}

export function chooseRoute(
  state: RunState,
  branchIndex: RouteBranchIndex,
  context: JourneyContext,
): ActionResult {
  const check = canChooseRoute(state, branchIndex);
  return perform(state, "chooseRoute", check, ({ branch }) => {
    const { morphology, nodeTypes, rewards } = branch;
    const afterWave = state.routeOffer!.afterWave;
    const chosen: RunState = {
      ...state,
      routeOffer: null,
      routeChoices: [
        ...state.routeChoices,
        { afterWave, branch: { morphology, nodeTypes } },
      ],
      pendingRest: nodeTypes.includes("rest"),
    };
    const rewarded = applyRewards(
      chosen,
      rewards.filter((reward) => reward.kind !== "heal"),
      context,
    );
    const next = nodeTypes.includes("event")
      ? offerEvent(rewarded.state)
      : { ...rewarded.state, phase: nextAfterEvent(rewarded.state) };
    return {
      state: next,
      events: [
        { type: "routeChosen", branch: { morphology, nodeTypes } },
        ...rewarded.events,
      ],
    };
  });
}
