import type { HostileKindId } from "../../contracts/enemies.ts";
import type { HeroState } from "../../contracts/hero.ts";
import type { RngState, RngStreamStates } from "../../contracts/rng.ts";
import type {
  GoldSpentBySink,
  LevelUpOffer,
  PendingReforge,
  RunInventory,
  RunJourney,
  RunPhase,
  RunState,
  ShopState,
  WaveResult,
} from "../../contracts/run.ts";
import type { WaveMorphology } from "../../contracts/waves.ts";
import { LAUNCH_PHASES } from "../../rules/actions.ts";

export interface RunProgress {
  readonly phase: RunPhase;
  readonly wave: number;
  readonly hero: HeroState;
  readonly gold: number;
  readonly goldEarned: number;
  readonly goldSpent: number;
  readonly goldSpentBySink: GoldSpentBySink;
  readonly encounteredHostiles: readonly HostileKindId[];
  readonly shop: ShopState | null;
  readonly pendingReforge: PendingReforge | null;
  readonly pendingLevelUps: number;
  readonly levelUpOffer: LevelUpOffer | null;
  readonly waveResults: readonly WaveResult[];
  readonly rng: RngStreamStates;
  readonly inventory: RunInventory;
  readonly journey: RunJourney;
}

const RESUMABLE_PHASES: readonly RunPhase[] = [
  "combat",
  "levelUp",
  "pathMap",
  "event",
  "rest",
  "shop",
  "forge",
];

export function assertResumable(state: RunState, waveCount: number): void {
  if (!RESUMABLE_PHASES.includes(state.phase)) {
    throw new RangeError(`Cannot resume a run during ${state.phase}`);
  }
  if (state.wave > waveCount) {
    throw new RangeError(`Cannot resume wave ${state.wave}`);
  }
  if (state.phase === "levelUp" && state.levelUpOffer === null) {
    throw new RangeError("Cannot resume a level-up without its offer");
  }
  const destination =
    state.phase === "levelUp" ? state.levelUpOffer!.resumePhase : state.phase;
  if (state.pendingRest && LAUNCH_PHASES.includes(destination)) {
    throw new RangeError("Cannot resume the camp while a rest is pending");
  }
  if (state.phase === "pathMap" && state.routeOffer === null) {
    throw new RangeError("Cannot resume a fork without its offer");
  }
  if (state.phase === "event" && state.eventOffer === null) {
    throw new RangeError("Cannot resume an event without its offer");
  }
}

export function toRunState(
  seed: number,
  morphology: WaveMorphology,
  combatRng: RngState,
  progress: RunProgress,
): RunState {
  const { rng, inventory, journey, ...rest } = progress;
  return {
    ...rest,
    ...inventory,
    ...journey,
    seed,
    morphology,
    relicId: null,
    manualOffer: null,
    defeatedBy: null,
    rng: { ...rng, combat: combatRng },
  };
}
