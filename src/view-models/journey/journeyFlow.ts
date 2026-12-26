import type { RestChoice, RouteBranchIndex } from "../../contracts/routes.ts";
import { EVENT_SPECS_BY_ID } from "../../data/events.ts";
import type { Run } from "../../sim/run.ts";
import { eventResultVm, type EventResultVm } from "./eventResultVm.ts";
import { eventVm, type EventOfferVm } from "./eventVm.ts";
import { pathMapVm, type PathMapVm } from "./pathMapVm.ts";
import { restVm, type RestVm } from "./restVm.ts";

export type JourneyAction =
  | { readonly type: "chooseRoute"; readonly branchIndex: RouteBranchIndex }
  | { readonly type: "chooseEvent"; readonly optionIndex: number }
  | { readonly type: "declineEvent" }
  | { readonly type: "continueEvent" }
  | { readonly type: "takeRest"; readonly choice: RestChoice };

export interface JourneyVm {
  readonly pathMap: PathMapVm | null;
  readonly event: EventOfferVm | EventResultVm | null;
  readonly rest: RestVm | null;
}

export const NO_JOURNEY: JourneyVm = {
  pathMap: null,
  event: null,
  rest: null,
};

export class JourneyFlow {
  private result: EventResultVm | null = null;

  get showingResult(): boolean {
    return this.result !== null;
  }

  reset(): void {
    this.result = null;
  }

  apply(run: Run, action: JourneyAction): boolean {
    if (action.type === "continueEvent") {
      this.reset();
      return false;
    }
    if (this.result !== null) return false;
    switch (action.type) {
      case "chooseRoute":
        return run.chooseRoute(action.branchIndex).ok;
      case "chooseEvent":
        return this.chooseEvent(run, action.optionIndex);
      case "declineEvent":
        return run.declineEvent().ok;
      case "takeRest":
        return run.takeRest(action.choice).ok;
    }
  }

  compose(run: Run): JourneyVm {
    if (this.result !== null) return { ...NO_JOURNEY, event: this.result };
    return {
      pathMap: run.phase === "pathMap" ? pathMapVm(run) : null,
      event: run.phase === "event" ? eventVm(run) : null,
      rest: run.phase === "rest" ? restVm(run) : null,
    };
  }

  private chooseEvent(run: Run, optionIndex: number): boolean {
    const offer = run.journey.eventOffer;
    const result = run.resolveEvent(optionIndex);
    if (offer === null || !result.ok) return false;
    const { name } = EVENT_SPECS_BY_ID[offer.eventId];
    this.result = eventResultVm(run, name, result.events);
    return true;
  }
}
