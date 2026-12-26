import {
  MAX_DPS_P90_TO_P25_RATIO,
  MAX_SECT_MEDIAN_CLEAR_TIME_GAP,
  MAX_WAVE_SECONDS,
  MIN_WAVE_SECONDS,
  POWER_PROFILES,
  type SectId,
} from "../../src/contracts/index.ts";
import {
  dpsRatio,
  goldRatio,
  isOutOfBounds,
  median,
  medianRunSeconds,
  outcomesFor,
  rawDpsRatio,
  sectGap,
} from "./metrics.ts";
import type { BalanceResult, WaveOutcome } from "./types.ts";

const HEADERS = [
  "Wave",
  "Clear p25",
  "Clear p50",
  "Clear p90",
  "DPS p90/p25",
  "Gold spent/usable p25 / p50 / p90",
] as const;

function clearCell(outcomes: readonly WaveOutcome[]): string {
  const seconds = outcomes.map((outcome) => outcome.clearSeconds);
  const died = outcomes.some((outcome) => outcome.status === "defeated");
  const failed = outcomes.some(
    (outcome) =>
      outcome.status !== "cleared" || isOutOfBounds(outcome.clearSeconds),
  );
  const range =
    seconds.length > 1
      ? ` [${Math.min(...seconds).toFixed(0)}-${Math.max(...seconds).toFixed(0)}]`
      : "";
  const mark = died ? " DIED" : failed ? " !" : "";
  return `${median(seconds).toFixed(1)}s${range}${mark}`;
}

function percent(ratio: number): string {
  return `${(ratio * 100).toFixed(0)}%`;
}

function waveRow(
  result: BalanceResult,
  sectId: SectId,
  wave: number,
): string[] {
  const outcomes = POWER_PROFILES.map((profile) =>
    outcomesFor(result, sectId, profile, wave),
  );
  return [
    String(wave),
    ...outcomes.map(clearCell),
    dpsRatio(result, sectId, wave)?.toFixed(2) ?? "-",
    outcomes.map((list) => percent(goldRatio(list))).join(" / "),
  ];
}

function table(rows: readonly (readonly string[])[]): string[] {
  const widths = rows[0]!.map((_, column) =>
    Math.max(...rows.map((row) => row[column]!.length)),
  );
  const format = (row: readonly string[]): string =>
    row.map((cell, column) => cell.padEnd(widths[column]!)).join(" | ");
  const rule = widths.map((width) => "-".repeat(width)).join("-+-");
  return [format(rows[0]!), rule, ...rows.slice(1).map(format)];
}

function gearSourceLine(realGearLastWave: number): string {
  if (realGearLastWave === 0) return "Gear: injected by the content pack.";
  return `Gear: waves 1-${realGearLastWave} real shop/forge purchases.`;
}

function header(result: BalanceResult): string[] {
  const lines = [
    `Balance bot | mode: ${result.mode} | content: ${result.packId} | ` +
      `seeds: ${result.seeds.join(",")}`,
    `Bounds: clear ${MIN_WAVE_SECONDS}-${MAX_WAVE_SECONDS}s, ` +
      `DPS p90/p25 <= ${MAX_DPS_P90_TO_P25_RATIO.toFixed(2)}`,
    gearSourceLine(result.realGearLastWave),
  ];
  if (result.skippedSects.length > 0) {
    lines.push(`Skipped sects (no content): ${result.skippedSects.join(", ")}`);
  }
  if (result.skippedWaves.length > 0) {
    lines.push(`Skipped waves (no content): ${result.skippedWaves.join(", ")}`);
  }
  return lines;
}

function sectGapLines(result: BalanceResult): string[] {
  const gap = sectGap(result);
  if (gap === null) return [];
  const medians = result.sects.map(
    (sectId) => `${sectId} ${medianRunSeconds(result, sectId).toFixed(1)}s`,
  );
  return [
    `Whole-run median clear (p50): ${medians.join(" | ")}`,
    `Sect median clear gap: ${(gap * 100).toFixed(1)}% ` +
      `(limit ${percent(MAX_SECT_MEDIAN_CLEAR_TIME_GAP)})`,
  ];
}

const RAW_RATIOS_PER_LINE = 10;

function rawDpsLines(result: BalanceResult): string[] {
  const samples = result.waves.flatMap((wave) => {
    const ratio = rawDpsRatio(result, wave);
    return ratio === null ? [] : [{ wave, ratio }];
  });
  if (samples.length === 0) return [];
  const ratios = samples.map((sample) => sample.ratio);
  const cells = samples.map(
    ({ wave, ratio }) => `W${wave} ${ratio.toFixed(2)}`,
  );
  const lines = [
    "Raw single-target DPS ratio lietHoa/huyenLoi " +
      "(reference build, no simulated gear): " +
      `median ${median(ratios).toFixed(2)}, ` +
      `range ${Math.min(...ratios).toFixed(2)}-` +
      `${Math.max(...ratios).toFixed(2)}`,
  ];
  for (let start = 0; start < cells.length; start += RAW_RATIOS_PER_LINE) {
    const row = cells.slice(start, start + RAW_RATIOS_PER_LINE);
    lines.push(`  ${row.join(" | ")}`);
  }
  return lines;
}

function footer(
  result: BalanceResult,
  violations: readonly string[],
): string[] {
  const lines = [...rawDpsLines(result), ...sectGapLines(result)];
  if (violations.length === 0) return [...lines, "PASS"];
  return [
    ...lines,
    `FAIL: ${violations.length} violation(s)`,
    ...violations.map((violation) => `  - ${violation}`),
  ];
}

export function formatReport(
  result: BalanceResult,
  violations: readonly string[],
): string {
  const sections = result.sects.flatMap((sectId) => [
    "",
    `Sect: ${sectId}`,
    ...table([
      HEADERS,
      ...result.waves.map((wave) => waveRow(result, sectId, wave)),
    ]),
  ]);
  return [
    ...header(result),
    ...sections,
    "",
    ...footer(result, violations),
  ].join("\n");
}
