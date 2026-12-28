import { TOTAL_WAVES } from "./constants.ts";
import { ELEMENTS, type ElementId } from "./elements.ts";

export const ZONES = [1, 2, 3, 4] as const;
export type ZoneId = (typeof ZONES)[number];

export interface ZoneSpec {
  readonly firstWave: number;
  readonly lastWave: number;
  readonly elements: readonly ElementId[];
  readonly baseEnemyDamage: number;
}

export const ZONE_SPECS: Readonly<Record<ZoneId, ZoneSpec>> = {
  1: {
    firstWave: 1,
    lastWave: 7,
    elements: ["tho", "kim"],
    baseEnemyDamage: 12,
  },
  2: {
    firstWave: 8,
    lastWave: 15,
    elements: ["hoa", "moc"],
    baseEnemyDamage: 20,
  },
  3: {
    firstWave: 16,
    lastWave: 23,
    elements: ["thuy", "kim"],
    baseEnemyDamage: 32,
  },
  4: {
    firstWave: 24,
    lastWave: 30,
    elements: ELEMENTS,
    baseEnemyDamage: 48,
  },
};

export const BOSS_WAVES = [5, 10, 15, 20, 25, 30] as const;
export type BossWave = (typeof BOSS_WAVES)[number];

export const MANUAL_OFFER_WAVES = [5, 10, 15, 20, 25] as const;
export const MANUAL_OFFER_COUNT = 3;

export const DENSITY_MORPHOLOGIES = ["swarm", "standard", "elite"] as const;
export type DensityMorphology = (typeof DENSITY_MORPHOLOGIES)[number];
export type WaveMorphology = DensityMorphology | "boss";

export interface MorphologySpec {
  readonly minEnemies: number;
  readonly maxEnemies: number;
  readonly targetAlive: number;
  readonly hpWeight: number;
  readonly damageMultiplier: number;
}

export const MORPHOLOGY_SPECS: Readonly<
  Record<DensityMorphology, MorphologySpec>
> = {
  swarm: {
    minEnemies: 160,
    maxEnemies: 220,
    targetAlive: 60,
    hpWeight: 0.55,
    damageMultiplier: 0.75,
  },
  standard: {
    minEnemies: 80,
    maxEnemies: 110,
    targetAlive: 36,
    hpWeight: 1,
    damageMultiplier: 1,
  },
  elite: {
    minEnemies: 18,
    maxEnemies: 28,
    targetAlive: 12,
    hpWeight: 4.5,
    damageMultiplier: 1.35,
  },
};

export const OPENING_MORPHOLOGIES = ["swarm", "standard"] as const;

export const ADAPTIVE_SPAWN = {
  scheduleFraction: 0.83,
  lowAliveFraction: 0.35,
  maxRateMultiplier: 1.6,
} as const;

export interface SubWaveSlice {
  readonly startIndex: number;
  readonly count: number;
  readonly hpTierMult: number;
  readonly burstCount: number;
  readonly safetySeconds: number;
  readonly maxAffixes: number;
}

export interface SubWaveSpec {
  readonly countPercents: readonly number[];
  readonly hpTierMults: readonly number[];
  readonly safetyFraction: number;
}

export const SUB_WAVE_SPECS: Readonly<Record<WaveMorphology, SubWaveSpec>> = {
  swarm: {
    countPercents: [12, 16, 20, 24, 28],
    hpTierMults: [0.85, 0.92, 1, 1.08, 1.15],
    safetyFraction: 0.18,
  },
  standard: {
    countPercents: [15, 20, 25, 40],
    hpTierMults: [0.85, 0.95, 1.05, 1.15],
    safetyFraction: 0.22,
  },
  elite: {
    countPercents: [25, 35, 40],
    hpTierMults: [0.9, 1, 1.1],
    safetyFraction: 0.3,
  },
  boss: { countPercents: [100], hpTierMults: [1], safetyFraction: 0 },
};

export const SUB_WAVE_RULES = {
  clearPercent: 70,
  delaySeconds: 1,
  burstPercent: 35,
  burstSeconds: 2.5,
  burstArcRadians: Math.PI / 3,
  openingEliteMaxAffixes: 1,
} as const;

export function assertWave(wave: number): void {
  if (!Number.isInteger(wave) || wave < 1 || wave > TOTAL_WAVES) {
    throw new RangeError(`Wave must be an integer in 1..${TOTAL_WAVES}: ${wave}`);
  }
}

export function isBossWave(wave: number): wave is BossWave {
  return (BOSS_WAVES as readonly number[]).includes(wave);
}

export function zoneOfWave(wave: number): ZoneId {
  assertWave(wave);
  if (wave <= ZONE_SPECS[1].lastWave) return 1;
  if (wave <= ZONE_SPECS[2].lastWave) return 2;
  if (wave <= ZONE_SPECS[3].lastWave) return 3;
  return 4;
}
