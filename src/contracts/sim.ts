import type { HeroComputedStats, HeroState } from "./hero.ts";
import type { LegendaryEffectId, ManualId, RelicId, SetBonusId } from "./gear.ts";
import type { RngState } from "./rng.ts";
import type { SimEventQueue } from "./simEvents.ts";
import type { WorldSnapshot } from "./snapshot.ts";
import type { WaveMorphology } from "./waves.ts";

export interface SimInput {
  moveX: number;
  moveZ: number;
  aimX: number;
  aimZ: number;
  autoAim: boolean;
  dash: boolean;
  buffSlot0: boolean;
  buffSlot1: boolean;
}

export interface WaveSpec {
  readonly wave: number;
  readonly morphology: WaveMorphology;
  readonly totalHp: number;
  readonly enemyCount: number;
  readonly targetAlive: number;
  readonly goldBudget: number;
}

export interface SimSetup {
  readonly wave: WaveSpec;
  readonly hero: HeroState;
  readonly stats: HeroComputedStats;
  readonly legendaryEffectIds: readonly LegendaryEffectId[];
  readonly setBonusIds: readonly SetBonusId[];
  readonly manualIds: readonly ManualId[];
  readonly relicId: RelicId | null;
  readonly combatRng: RngState;
}

export interface Sim {
  readonly snapshot: Readonly<WorldSnapshot>;
  readonly events: SimEventQueue;
  step(input: Readonly<SimInput>): void;
  combatRng(): RngState;
}

export type CreateSim = (setup: SimSetup) => Sim;
