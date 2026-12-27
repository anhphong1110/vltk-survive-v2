import {
  assertWave,
  isBossWave,
  ZONE_SPECS,
  zoneOfWave,
  type WaveMorphology,
} from "./waves.ts";

export interface PowerAnchor {
  readonly wave: number;
  readonly dpsSingleP50: number;
  readonly ehpP50: number;
  readonly dmgScale: number;
  readonly speedScale: number;
  readonly minEliteAffixes: number;
  readonly maxEliteAffixes: number;
}

export const POWER_ANCHORS: readonly [PowerAnchor, ...PowerAnchor[]] = [
  {
    wave: 1,
    dpsSingleP50: 28,
    ehpP50: 122,
    dmgScale: 1,
    speedScale: 1,
    minEliteAffixes: 1,
    maxEliteAffixes: 1,
  },
  {
    wave: 5,
    dpsSingleP50: 112,
    ehpP50: 175,
    dmgScale: 1.18,
    speedScale: 1.04,
    minEliteAffixes: 1,
    maxEliteAffixes: 1,
  },
  {
    wave: 10,
    dpsSingleP50: 218,
    ehpP50: 260,
    dmgScale: 1.41,
    speedScale: 1.09,
    minEliteAffixes: 1,
    maxEliteAffixes: 1,
  },
  {
    wave: 15,
    dpsSingleP50: 313,
    ehpP50: 380,
    dmgScale: 1.63,
    speedScale: 1.14,
    minEliteAffixes: 1,
    maxEliteAffixes: 2,
  },
  {
    wave: 20,
    dpsSingleP50: 441,
    ehpP50: 520,
    dmgScale: 1.86,
    speedScale: 1.19,
    minEliteAffixes: 1,
    maxEliteAffixes: 2,
  },
  {
    wave: 25,
    dpsSingleP50: 583,
    ehpP50: 690,
    dmgScale: 2.08,
    speedScale: 1.24,
    minEliteAffixes: 2,
    maxEliteAffixes: 2,
  },
  {
    wave: 30,
    dpsSingleP50: 679,
    ehpP50: 880,
    dmgScale: 2.31,
    speedScale: 1.29,
    minEliteAffixes: 2,
    maxEliteAffixes: 2,
  },
];

type InterpolatedStat = "dpsSingleP50" | "ehpP50" | "dmgScale" | "speedScale";

function anchorAtOrBefore(wave: number): PowerAnchor {
  let found = POWER_ANCHORS[0];
  for (const anchor of POWER_ANCHORS) {
    if (anchor.wave <= wave) found = anchor;
  }
  return found;
}

function interpolate(wave: number, stat: InterpolatedStat): number {
  assertWave(wave);
  const lower = anchorAtOrBefore(wave);
  const upper = POWER_ANCHORS.find((anchor) => anchor.wave > wave);
  if (lower.wave === wave || upper === undefined) return lower[stat];
  const progress = (wave - lower.wave) / (upper.wave - lower.wave);
  return lower[stat] * (upper[stat] / lower[stat]) ** progress;
}

export function ehpP50(wave: number): number {
  return interpolate(wave, "ehpP50");
}

export function dmgScale(wave: number): number {
  return interpolate(wave, "dmgScale");
}

export function speedScale(wave: number): number {
  return interpolate(wave, "speedScale");
}

export interface EliteAffixRange {
  readonly min: number;
  readonly max: number;
}

export function eliteAffixRange(wave: number): EliteAffixRange {
  assertWave(wave);
  const anchor = anchorAtOrBefore(wave);
  return { min: anchor.minEliteAffixes, max: anchor.maxEliteAffixes };
}

export function enemyBaseDamage(wave: number): number {
  return ZONE_SPECS[zoneOfWave(wave)].baseEnemyDamage * dmgScale(wave);
}

export const POWER_PROFILES = ["p25", "p50", "p90"] as const;
export type PowerProfile = (typeof POWER_PROFILES)[number];

export interface BotProfileSpec {
  readonly pickupRate: number;
  readonly dodgeRate: number;
  readonly minOpenRingSlots: number;
}

export const BOT_PROFILE_SPECS: Readonly<
  Record<PowerProfile, BotProfileSpec>
> = {
  p25: { pickupRate: 0.7, dodgeRate: 0.4, minOpenRingSlots: 0 },
  p50: { pickupRate: 0.85, dodgeRate: 0.65, minOpenRingSlots: 3 },
  p90: { pickupRate: 0.95, dodgeRate: 0.85, minOpenRingSlots: 5 },
};

export const MAX_DPS_P90_TO_P25_RATIO = 1.7;
export const MAX_SECT_MEDIAN_CLEAR_TIME_GAP = 0.15;

const PROFILE_SPREAD = Math.sqrt(MAX_DPS_P90_TO_P25_RATIO);

export const PROFILE_DPS_MULTIPLIERS: Readonly<Record<PowerProfile, number>> = {
  p25: 1 / PROFILE_SPREAD,
  p50: 1,
  p90: PROFILE_SPREAD,
};

export const DPS_SOURCE_SHARES = {
  levelsAndSkills: 0.4,
  gearAndEnhance: 0.35,
  gemsPotionsAndRing: 0.25,
} as const;

export const TARGET_MULTIPLIERS: Readonly<Record<WaveMorphology, number>> = {
  swarm: 5.2,
  standard: 3.7,
  elite: 1.9,
  boss: 1.15,
};

export function dpsSingle(wave: number, profile: PowerProfile = "p50"): number {
  return interpolate(wave, "dpsSingleP50") * PROFILE_DPS_MULTIPLIERS[profile];
}

export function dpsEffective(
  wave: number,
  morphology: WaveMorphology,
  profile: PowerProfile = "p50",
): number {
  return dpsSingle(wave, profile) * TARGET_MULTIPLIERS[morphology];
}

export const NORMAL_WAVE_OVERHEAD_SECONDS = 16;
export const BOSS_WAVE_OVERHEAD_SECONDS = 10;

export function overheadSeconds(wave: number): number {
  assertWave(wave);
  return isBossWave(wave)
    ? BOSS_WAVE_OVERHEAD_SECONDS
    : NORMAL_WAVE_OVERHEAD_SECONDS;
}

export function targetSeconds(wave: number): number {
  assertWave(wave);
  return isBossWave(wave)
    ? 88 + (37 * (wave - 5)) / 25
    : 76 + (32 * (wave - 1)) / 28;
}

export function waveHp(wave: number, morphology: WaveMorphology): number {
  const combatSeconds = targetSeconds(wave) - overheadSeconds(wave);
  return Math.round(dpsEffective(wave, morphology) * combatSeconds);
}

export function expectedClearSeconds(
  wave: number,
  morphology: WaveMorphology,
  profile: PowerProfile = "p50",
): number {
  return (
    overheadSeconds(wave) +
    waveHp(wave, morphology) / dpsEffective(wave, morphology, profile)
  );
}

export const TOTAL_GOLD_BUDGET = 11_895;
const BOSS_GOLD_MULTIPLIER = 0.85;

export function goldBudget(wave: number): number {
  assertWave(wave);
  const linear = 120 + 20 * (wave - 1);
  return Math.round(linear * (isBossWave(wave) ? BOSS_GOLD_MULTIPLIER : 1));
}
