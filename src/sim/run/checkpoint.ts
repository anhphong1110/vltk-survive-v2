import type { HeroState } from "../../contracts/hero.ts";
import { seedRngStreamStates, type RngState } from "../../contracts/rng.ts";
import type {
  LevelUpOffer,
  RunInventory,
  RunPhase,
  RunState,
  WaveResult,
} from "../../contracts/run.ts";
import type { WaveMorphology } from "../../contracts/waves.ts";

export interface RunProgress {
  readonly phase: RunPhase;
  readonly wave: number;
  readonly hero: HeroState;
  readonly gold: number;
  readonly goldEarned: number;
  readonly pendingLevelUps: number;
  readonly levelUpOffer: LevelUpOffer | null;
  readonly waveResults: readonly WaveResult[];
  readonly lootRng: RngState;
  readonly inventory: RunInventory;
}

const RESUMABLE_PHASES: readonly RunPhase[] = ["combat", "levelUp", "shop"];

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
  const { lootRng, inventory, ...rest } = progress;
  return {
    ...rest,
    ...inventory,
    seed,
    morphology,
    goldSpent: 0,
    relicId: null,
    manualIds: [],
    pendingReforge: null,
    manualOffer: null,
    routeOffer: null,
    routeChoices: [],
    eventOffer: null,
    shop: null,
    defeatedBy: null,
    rng: { ...seedRngStreamStates(seed), combat: combatRng, loot: lootRng },
  };
}
