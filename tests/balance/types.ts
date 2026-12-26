import type {
  HeroComputedStats,
  HeroState,
  PowerProfile,
  SectId,
  WaveMorphology,
} from "../../src/contracts/index.ts";
import type { WaveTableSpec } from "../../src/data/index.ts";
import type { LoadoutProvider, SimContent } from "../../src/sim/index.ts";

export interface GearRequest {
  readonly content: SimContent;
  readonly profile: PowerProfile;
  readonly baseStats: HeroComputedStats;
  readonly hero: HeroState;
}

export type GearFactory = (request: GearRequest) => LoadoutProvider;

export interface ContentPack {
  readonly id: string;
  createContent(): SimContent;
  readonly heroes: Readonly<Partial<Record<SectId, HeroState>>>;
  readonly baseStats: HeroComputedStats;
  readonly smokeWaves: readonly number[];
  readonly fullWaves: readonly number[];
  readonly waveTables: readonly WaveTableSpec[];
  morphologyFor(wave: number): WaveMorphology;
  readonly createGear: GearFactory;
}

export type BalanceMode = "smoke" | "full";

export interface BalanceOptions {
  readonly mode: BalanceMode;
  readonly pack: ContentPack;
  readonly seeds: readonly number[];
  readonly waves: readonly number[];
  readonly sects: readonly SectId[];
}

export type WaveStatus = "cleared" | "defeated" | "timeout" | "unreached";

export interface WaveOutcome {
  readonly wave: number;
  readonly status: WaveStatus;
  readonly clearSeconds: number;
  readonly hpRatio: number;
  readonly goldCollected: number;
  readonly goldSpent: number;
  readonly goldUsable: number;
}

export interface CampaignRun {
  readonly seed: number;
  readonly sectId: SectId;
  readonly profile: PowerProfile;
  readonly waves: readonly WaveOutcome[];
}

export interface DpsSample {
  readonly sectId: SectId;
  readonly wave: number;
  readonly profile: PowerProfile;
  readonly dps: number;
}

export interface RawDpsSample {
  readonly sectId: SectId;
  readonly wave: number;
  readonly dps: number;
}

export interface BalanceResult {
  readonly mode: BalanceMode;
  readonly packId: string;
  readonly seeds: readonly number[];
  readonly waves: readonly number[];
  readonly sects: readonly SectId[];
  readonly skippedWaves: readonly number[];
  readonly skippedSects: readonly SectId[];
  readonly runs: readonly CampaignRun[];
  readonly dps: readonly DpsSample[];
  readonly rawDps: readonly RawDpsSample[];
}
