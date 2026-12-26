import type { HeroState } from "../../contracts/hero.ts";
import type { RngState, RngStreamStates } from "../../contracts/rng.ts";
import type {
  LevelUpOffer,
  PendingReforge,
  RunInventory,
  RunPhase,
  RunState,
  ShopState,
  WaveResult,
} from "../../contracts/run.ts";
import type { WaveMorphology } from "../../contracts/waves.ts";

export interface RunProgress {
  readonly phase: RunPhase;
  readonly wave: number;
  readonly hero: HeroState;
  readonly gold: number;
  readonly goldEarned: number;
  readonly goldSpent: number;
  readonly shop: ShopState | null;
  readonly pendingReforge: PendingReforge | null;
  readonly pendingLevelUps: number;
  readonly levelUpOffer: LevelUpOffer | null;
  readonly waveResults: readonly WaveResult[];
  readonly rng: RngStreamStates;
  readonly inventory: RunInventory;
}

const RESUMABLE_PHASES: readonly RunPhase[] = [
  "combat",
  "levelUp",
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
}

export function toRunState(
  seed: number,
  morphology: WaveMorphology,
  combatRng: RngState,
  progress: RunProgress,
): RunState {
  const { rng, inventory, ...rest } = progress;
  return {
    ...rest,
    ...inventory,
    seed,
    morphology,
    relicId: null,
    manualIds: [],
    manualOffer: null,
    routeOffer: null,
    routeChoices: [],
    eventOffer: null,
    defeatedBy: null,
    rng: { ...rng, combat: combatRng },
  };
}
