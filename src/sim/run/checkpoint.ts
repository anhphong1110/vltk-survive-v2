import { GEAR_SLOTS } from "../../contracts/gear.ts";
import { POTIONS, type PotionCounts } from "../../contracts/economy.ts";
import type { HeroState } from "../../contracts/hero.ts";
import { seedRngStreamStates, type RngState } from "../../contracts/rng.ts";
import type {
  LevelUpOffer,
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

function gearSlots<T>(value: T): Record<(typeof GEAR_SLOTS)[number], T> {
  return Object.fromEntries(
    GEAR_SLOTS.map((slot) => [slot, value]),
  ) as Record<(typeof GEAR_SLOTS)[number], T>;
}

export function toRunState(
  seed: number,
  morphology: WaveMorphology,
  combatRng: RngState,
  progress: RunProgress,
): RunState {
  const { lootRng, ...rest } = progress;
  return {
    ...rest,
    seed,
    morphology,
    goldSpent: 0,
    relicId: null,
    manualIds: [],
    gear: [],
    nextGearInstanceId: 0,
    equipped: gearSlots(null),
    slotEnhance: gearSlots(0 as const),
    gems: [],
    potions: Object.fromEntries(
      POTIONS.map((potion) => [potion, 0]),
    ) as PotionCounts,
    forgeCounters: {},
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
