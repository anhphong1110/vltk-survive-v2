import {
  isBossWave,
  MAX_DPS_P90_TO_P25_RATIO,
  MAX_SECT_MEDIAN_CLEAR_TIME_GAP,
  MAX_WAVE_SECONDS,
  MIN_WAVE_SECONDS,
  TOTAL_WAVES,
  type PowerProfile,
  type SectId,
} from "../../src/contracts/index.ts";
import type { BalanceResult, CampaignRun, WaveOutcome } from "./types.ts";

export const NORMAL_P50_TARGET = {
  firstWave: 1,
  lastWave: 29,
  minSeconds: 71,
  maxSeconds: 136,
} as const;
export const MAX_P25_CLEAR_SECONDS = 168;
export const MAX_AUDIT_SECT_GAP = 0.1;
export const P50_RUN_COMBAT_SECONDS = { min: 2640, max: 3240 } as const;
export const MIN_P50_SEEDS = 3;
export const RATIO_TOLERANCE = 1e-6;

export function median(values: readonly number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1
    ? sorted[middle]!
    : (sorted[middle - 1]! + sorted[middle]!) / 2;
}

export function outcomesFor(
  result: BalanceResult,
  sectId: SectId,
  profile: PowerProfile,
  wave: number,
): WaveOutcome[] {
  return result.runs
    .filter((run) => run.sectId === sectId && run.profile === profile)
    .flatMap((run) => run.waves.filter((outcome) => outcome.wave === wave));
}

export function dpsRatio(
  result: BalanceResult,
  sectId: SectId,
  wave: number,
): number | null {
  const samples = result.dps.filter(
    (sample) => sample.sectId === sectId && sample.wave === wave,
  );
  const dpsOf = (seed: number, profile: PowerProfile): number | undefined =>
    samples.find(
      (sample) => sample.seed === seed && sample.profile === profile,
    )?.dps;
  const ratios = result.seeds.flatMap((seed) => {
    const low = dpsOf(seed, "p25");
    const high = dpsOf(seed, "p90");
    return low === undefined || high === undefined ? [] : [high / low];
  });
  return ratios.length === 0 ? null : Math.max(...ratios);
}

export function goldRatio(outcomes: readonly WaveOutcome[]): number {
  return median(
    outcomes.map((outcome) =>
      outcome.goldUsable === 0 ? 0 : outcome.goldSpent / outcome.goldUsable,
    ),
  );
}

export function isOutOfBounds(seconds: number): boolean {
  return seconds < MIN_WAVE_SECONDS || seconds > MAX_WAVE_SECONDS;
}

function waveViolation(outcome: WaveOutcome): string | null {
  if (outcome.status === "defeated") return "hero died";
  if (outcome.status === "timeout") return "wave never cleared";
  if (outcome.status === "unreached") return "wave never reached";
  if (!isOutOfBounds(outcome.clearSeconds)) return null;
  return (
    `clear time ${outcome.clearSeconds.toFixed(1)}s outside ` +
    `${MIN_WAVE_SECONDS}-${MAX_WAVE_SECONDS}s`
  );
}

function runViolations(run: CampaignRun): string[] {
  return run.waves.flatMap((outcome) => {
    const violation = waveViolation(outcome);
    if (violation === null) return [];
    const where = `${run.sectId} wave ${outcome.wave} ${run.profile}`;
    return [`${where} seed ${run.seed}: ${violation}`];
  });
}

function dpsViolations(result: BalanceResult): string[] {
  return result.sects.flatMap((sectId) =>
    result.waves.flatMap((wave) => {
      const ratio = dpsRatio(result, sectId, wave);
      if (ratio === null) return [];
      if (ratio <= MAX_DPS_P90_TO_P25_RATIO + RATIO_TOLERANCE) return [];
      const limit = MAX_DPS_P90_TO_P25_RATIO.toFixed(2);
      return [
        `${sectId} wave ${wave}: DPS p90/p25 ${ratio.toFixed(2)} > ${limit}`,
      ];
    }),
  );
}

function clearTargetViolations(result: BalanceResult): string[] {
  return result.sects.flatMap((sectId) =>
    result.waves.flatMap((wave) => {
      const p50 = outcomesFor(result, sectId, "p50", wave);
      const p25 = outcomesFor(result, sectId, "p25", wave);
      return [
        ...p50Violations(sectId, wave, p50),
        ...p25Violations(sectId, wave, p25),
      ];
    }),
  );
}

function p50Violations(
  sectId: SectId,
  wave: number,
  outcomes: readonly WaveOutcome[],
): string[] {
  const { firstWave, lastWave, minSeconds, maxSeconds } = NORMAL_P50_TARGET;
  if (wave < firstWave || wave > lastWave || isBossWave(wave)) return [];
  const seconds = median(outcomes.map((outcome) => outcome.clearSeconds));
  if (seconds >= minSeconds && seconds <= maxSeconds) return [];
  return [
    `${sectId} wave ${wave}: p50 median ${seconds.toFixed(1)}s outside ` +
      `${minSeconds}-${maxSeconds}s`,
  ];
}

function p25Violations(
  sectId: SectId,
  wave: number,
  outcomes: readonly WaveOutcome[],
): string[] {
  const slowest = Math.max(...outcomes.map((outcome) => outcome.clearSeconds));
  if (slowest <= MAX_P25_CLEAR_SECONDS) return [];
  return [
    `${sectId} wave ${wave}: p25 ${slowest.toFixed(1)}s > ` +
      `${MAX_P25_CLEAR_SECONDS}s`,
  ];
}

export function medianRunSeconds(
  result: BalanceResult,
  sectId: SectId,
): number {
  return median(
    result.runs
      .filter((run) => run.sectId === sectId && run.profile === "p50")
      .map((run) =>
        run.waves.reduce((total, wave) => total + wave.clearSeconds, 0),
      ),
  );
}

export function sectGap(result: BalanceResult): number | null {
  if (result.sects.length < 2) return null;
  const totals = result.sects.map((sectId) => medianRunSeconds(result, sectId));
  return Math.max(...totals) / Math.min(...totals) - 1;
}

export function rawDpsRatio(
  result: BalanceResult,
  wave: number,
): number | null {
  const dpsOf = (sectId: SectId): number | undefined =>
    result.rawDps.find(
      (sample) => sample.sectId === sectId && sample.wave === wave,
    )?.dps;
  const lietHoa = dpsOf("lietHoa");
  const huyenLoi = dpsOf("huyenLoi");
  if (lietHoa === undefined || huyenLoi === undefined) return null;
  return lietHoa / huyenLoi;
}

function runDurationViolations(result: BalanceResult): string[] {
  const { waves, seeds } = result;
  if (waves.length < TOTAL_WAVES || seeds.length < MIN_P50_SEEDS) return [];
  const { min, max } = P50_RUN_COMBAT_SECONDS;
  return result.sects.flatMap((sectId) => {
    const seconds = medianRunSeconds(result, sectId);
    if (seconds >= min && seconds <= max) return [];
    return [
      `${sectId}: p50 whole-run combat ${seconds.toFixed(1)}s outside ` +
        `${min}-${max}s`,
    ];
  });
}

export function sectGapLimit({ waves, seeds }: BalanceResult): number {
  return waves.length < TOTAL_WAVES || seeds.length < MIN_P50_SEEDS
    ? MAX_SECT_MEDIAN_CLEAR_TIME_GAP
    : MAX_AUDIT_SECT_GAP;
}

export function findViolations(result: BalanceResult): string[] {
  const gap = sectGap(result);
  const gapViolation =
    gap !== null && gap > sectGapLimit(result)
      ? [`sect median clear time gap ${(gap * 100).toFixed(1)}% is too wide`]
      : [];
  return [
    ...result.runs.flatMap(runViolations),
    ...dpsViolations(result),
    ...clearTargetViolations(result),
    ...runDurationViolations(result),
    ...gapViolation,
  ];
}
