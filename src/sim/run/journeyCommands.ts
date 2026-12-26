import type { RestChoice, RouteBranchIndex } from "../../contracts/routes.ts";
import type { RunPhase } from "../../contracts/run.ts";
import type { ActionResult } from "../../rules/actions.ts";
import { declineEvent, resolveEvent } from "../../rules/events.ts";
import { takeRest } from "../../rules/rest.ts";
import type { JourneyContext } from "../../rules/rewards.ts";
import { chooseRoute } from "../../rules/routes.ts";
import { RunCommands } from "./commands.ts";

export abstract class JourneyCommands extends RunCommands {
  abstract phase: RunPhase;
  abstract get maxHp(): number;
  abstract autoResolveLevelUps(): void;
  protected abstract continueJourney(): void;

  chooseRoute(branchIndex: RouteBranchIndex): ActionResult {
    const state = this.state();
    return this.settle(chooseRoute(state, branchIndex, this.context()));
  }

  resolveEvent(optionIndex: number): ActionResult {
    const state = this.state();
    return this.settle(resolveEvent(state, optionIndex, this.context()));
  }

  declineEvent(): ActionResult {
    return this.settle(declineEvent(this.state()));
  }

  takeRest(choice: RestChoice): ActionResult {
    return this.settle(takeRest(this.state(), choice, this.context()));
  }

  autoResolveJourney(): void {
    for (;;) {
      this.autoResolveLevelUps();
      if (this.phase === "pathMap") this.chooseRoute(0);
      else if (this.phase === "event") this.declineEvent();
      else if (this.phase === "rest") this.takeRest("meditate");
      else return;
    }
  }

  private context(): JourneyContext {
    return { maxHp: this.maxHp };
  }

  private settle(result: ActionResult): ActionResult {
    if (result.ok) {
      this.adopt(result.state);
      this.continueJourney();
    }
    return result;
  }
}
