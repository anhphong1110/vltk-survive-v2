import {
  ADAPTIVE_SPAWN,
  assertWave,
  BOSS_SPECS,
  DENSITY_MORPHOLOGIES,
  dmgScale,
  eliteAffixRange,
  enemyBaseDamage,
  goldBudget,
  isBossWave,
  MAX_ACTIVE_ENEMIES,
  MORPHOLOGY_SPECS,
  overheadSeconds,
  speedScale,
  SUB_WAVE_RULES,
  SUB_WAVE_SPECS,
  targetSeconds,
  TOTAL_WAVES,
  waveHp,
  type MorphologySpec,
  type SubWaveSlice,
  type WaveMorphology,
  type WaveSpec,
} from "../contracts/index.ts";
import type { WaveTuning } from "../data/schema/waves.ts";

export interface MorphologyDefinition {
  readonly enemyCount: number;
  readonly targetAlive: number;
  readonly hpWeight: number;
  readonly damageMultiplier: number;
}

export interface SpawnPacing {
  readonly scheduleSeconds: number;
  readonly baseRatePerSecond: number;
  readonly lowAliveThreshold: number;
  readonly maxRateMultiplier: number;
}

export interface WaveBudget extends WaveSpec {
  readonly targetSeconds: number;
  readonly overheadSeconds: number;
  readonly enemyHp: number;
  readonly enemyDamage: number;
  readonly dmgScale: number;
  readonly speedScale: number;
  readonly pacing: SpawnPacing | null;
}

export function waveMorphologies(wave: number): readonly WaveMorphology[] {
  assertWave(wave);
  return isBossWave(wave) ? ["boss"] : DENSITY_MORPHOLOGIES;
}

function bossBodyCount(wave: number): number {
  const boss = Object.values(BOSS_SPECS).find((spec) => spec.wave === wave);
  return boss?.bodyCount ?? 1;
}

function densityEnemyCount(wave: number, spec: MorphologySpec): number {
  const progress = (wave - 1) / (TOTAL_WAVES - 1);
  return Math.round(
    spec.minEnemies + (spec.maxEnemies - spec.minEnemies) * progress,
  );
}

export function waveMorphology(
  wave: number,
  morphology: WaveMorphology,
): MorphologyDefinition {
  if (!waveMorphologies(wave).includes(morphology)) {
    throw new RangeError(`Wave ${wave} cannot use morphology: ${morphology}`);
  }
  if (morphology === "boss") {
    const bodies = bossBodyCount(wave);
    return {
      enemyCount: bodies,
      targetAlive: bodies,
      hpWeight: 1,
      damageMultiplier: 1,
    };
  }
  const spec = MORPHOLOGY_SPECS[morphology];
  return {
    enemyCount: densityEnemyCount(wave, spec),
    targetAlive: spec.targetAlive,
    hpWeight: spec.hpWeight,
    damageMultiplier: spec.damageMultiplier,
  };
}

export function spawnPacing(
  wave: number,
  definition: Pick<MorphologyDefinition, "enemyCount" | "targetAlive">,
): SpawnPacing {
  const scheduleSeconds =
    ADAPTIVE_SPAWN.scheduleFraction * targetSeconds(wave);
  return {
    scheduleSeconds,
    baseRatePerSecond: definition.enemyCount / scheduleSeconds,
    lowAliveThreshold:
      definition.targetAlive * ADAPTIVE_SPAWN.lowAliveFraction,
    maxRateMultiplier: ADAPTIVE_SPAWN.maxRateMultiplier,
  };
}

export function subWaveSlices(
  wave: number,
  morphology: WaveMorphology,
  enemyCount: number,
): SubWaveSlice[] {
  const { countPercents, hpTierMults, safetyFraction } =
    SUB_WAVE_SPECS[morphology];
  const safetySeconds = Math.round(safetyFraction * targetSeconds(wave));
  const affixCap = eliteAffixRange(wave).max;
  let percent = 0;
  let startIndex = 0;
  return countPercents.map((share, index) => {
    percent += share;
    const count = Math.round((enemyCount * percent) / 100) - startIndex;
    const opening = morphology === "elite" && index === 0;
    const slice = {
      startIndex,
      count,
      hpTierMult: hpTierMults[index]!,
      burstCount: Math.ceil((count * SUB_WAVE_RULES.burstPercent) / 100),
      safetySeconds,
      maxAffixes: opening
        ? Math.min(affixCap, SUB_WAVE_RULES.openingEliteMaxAffixes)
        : affixCap,
    };
    startIndex += count;
    return slice;
  });
}

export function spawnRateMultiplier(pacing: SpawnPacing, alive: number): number {
  if (alive >= pacing.lowAliveThreshold) return 1;
  const shortfall = 1 - alive / pacing.lowAliveThreshold;
  return 1 + (pacing.maxRateMultiplier - 1) * shortfall;
}

export function spawnRatePerSecond(pacing: SpawnPacing, alive: number): number {
  if (alive >= MAX_ACTIVE_ENEMIES) return 0;
  return pacing.baseRatePerSecond * spawnRateMultiplier(pacing, alive);
}

export function tuneWaveBudget(
  budget: WaveBudget,
  tunings: readonly WaveTuning[],
): WaveBudget {
  const { wave, morphology, enemyCount } = budget;
  const tuning = tunings.find(
    (entry) =>
      entry.morphology === morphology &&
      wave >= entry.firstWave &&
      wave <= entry.lastWave,
  );
  if (tuning === undefined) return budget;
  const totalHp = Math.round(budget.totalHp * tuning.hpScale);
  const targetAlive = tuning.targetAlive ?? budget.targetAlive;
  return {
    ...budget,
    totalHp,
    enemyHp: totalHp / enemyCount,
    enemyDamage: budget.enemyDamage * tuning.damageScale,
    damageScale: tuning.damageScale,
    targetAlive,
    pacing:
      budget.pacing === null
        ? null
        : spawnPacing(wave, { enemyCount, targetAlive }),
  };
}

export function waveBudget(
  wave: number,
  morphology: WaveMorphology,
): WaveBudget {
  const definition = waveMorphology(wave, morphology);
  const totalHp = waveHp(wave, morphology);
  return {
    wave,
    morphology,
    totalHp,
    enemyCount: definition.enemyCount,
    targetAlive: definition.targetAlive,
    goldBudget: goldBudget(wave),
    targetSeconds: targetSeconds(wave),
    overheadSeconds: overheadSeconds(wave),
    enemyHp: totalHp / definition.enemyCount,
    enemyDamage: enemyBaseDamage(wave) * definition.damageMultiplier,
    dmgScale: dmgScale(wave),
    speedScale: speedScale(wave),
    pacing: morphology === "boss" ? null : spawnPacing(wave, definition),
  };
}
