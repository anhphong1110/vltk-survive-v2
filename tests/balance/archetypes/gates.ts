import {
  MAX_WAVE_SECONDS,
  MIN_WAVE_SECONDS,
  type PowerProfile,
  type SectId,
} from "../../../src/contracts/index.ts";
import type { Gate } from "../auditGates.ts";
import { median } from "../metrics.ts";
import type { CampaignRun } from "../types.ts";
import {
  MISBUILD_ARCHETYPE_IDS,
  STANDARD_ARCHETYPE_IDS,
  type ArchetypeId,
} from "./policies.ts";

export const MAX_ARCHETYPE_P25_SECONDS = 168;
export const MAX_ARCHETYPE_SECT_GAP = 0.15;
export const MAX_ARCHETYPE_LEAD = 0.12;
export const MISBUILD_SLOWDOWN = { min: 0.12, max: 0.22 } as const;

export interface ArchetypeRun extends CampaignRun {
  readonly archetype: ArchetypeId;
}

const pct = (ratio: number): string => `${(ratio * 100).toFixed(1)}%`;
const secs = (seconds: number): string => `${seconds.toFixed(1)}s`;

function select(
  runs: readonly ArchetypeRun[],
  archetype: ArchetypeId,
  sectId: SectId,
  profile?: PowerProfile,
): ArchetypeRun[] {
  return runs.filter(
    (run) =>
      run.archetype === archetype &&
      run.sectId === sectId &&
      (profile === undefined || run.profile === profile),
  );
}

export function wholeRunMedian(
  runs: readonly ArchetypeRun[],
  archetype: ArchetypeId,
  sectId: SectId,
): number {
  return median(
    select(runs, archetype, sectId, "p50").map((run) =>
      run.waves.reduce((total, wave) => total + wave.clearSeconds, 0),
    ),
  );
}

function samples(runs: readonly ArchetypeRun[]) {
  return runs.flatMap(({ seed, profile, waves }) =>
    waves.map((outcome) => ({
      ...outcome,
      where: `M${outcome.wave} ${profile} seed ${seed}`,
    })),
  );
}

interface Timing {
  readonly clearSeconds: number;
  readonly where: string;
}

export function stageMedians(runs: readonly ArchetypeRun[]): Timing[] {
  const groups = new Map<string, number[]>();
  for (const { profile, waves } of runs) {
    for (const { wave, clearSeconds } of waves) {
      const where = `M${wave} ${profile}`;
      const times = groups.get(where);
      if (times) times.push(clearSeconds);
      else groups.set(where, [clearSeconds]);
    }
  }
  return [...groups].map(([where, times]) => ({
    where,
    clearSeconds: median(times),
  }));
}

function extremeText(list: readonly Timing[]): {
  low: number;
  high: number;
  text: string;
} {
  const sorted = [...list].sort((a, b) => a.clearSeconds - b.clearSeconds);
  const low = sorted[0]!;
  const high = sorted.at(-1)!;
  return {
    low: low.clearSeconds,
    high: high.clearSeconds,
    text:
      `${secs(low.clearSeconds)} (${low.where}) .. ` +
      `${secs(high.clearSeconds)} (${high.where})`,
  };
}

function failures(list: ReturnType<typeof samples>): number {
  return list.filter((outcome) => outcome.status !== "cleared").length;
}

const isGatedProfile = (run: ArchetypeRun): boolean => run.profile !== "p90";

export function describeUngatedRanges(
  runs: readonly ArchetypeRun[],
  archetype: ArchetypeId,
  sectId: SectId,
): string {
  const highGear = stageMedians(select(runs, archetype, sectId, "p90"));
  const singleRuns = samples(select(runs, archetype, sectId));
  return (
    `p90 stage medians ${extremeText(highGear).text}; ` +
    `single seed runs ${extremeText(singleRuns).text}`
  );
}

function deathGate(
  runs: readonly ArchetypeRun[],
  label: string,
): Gate {
  const count = failures(samples(runs));
  return {
    name: `${label} deaths/failed stages (all profiles)`,
    measured: `${count} across ${runs.length} campaigns`,
    limit: "0",
    pass: runs.length > 0 && count === 0,
  };
}

function standardGates(
  runs: readonly ArchetypeRun[],
  archetype: ArchetypeId,
  sectId: SectId,
): Gate[] {
  const label = `${archetype} ${sectId}`;
  const own = select(runs, archetype, sectId);
  const gated = extremeText(stageMedians(own.filter(isGatedProfile)));
  const p25 = extremeText(
    stageMedians(select(runs, archetype, sectId, "p25")),
  );
  return [
    deathGate(own, label),
    {
      name: `${label} p25+p50 stage medians over seeds`,
      measured: gated.text,
      limit: `${MIN_WAVE_SECONDS}-${MAX_WAVE_SECONDS}s`,
      pass: gated.low >= MIN_WAVE_SECONDS && gated.high <= MAX_WAVE_SECONDS,
    },
    {
      name: `${label} slowest p25 stage median`,
      measured: secs(p25.high),
      limit: `<= ${MAX_ARCHETYPE_P25_SECONDS}s`,
      pass: p25.high <= MAX_ARCHETYPE_P25_SECONDS,
    },
  ];
}

function sectGapGate(
  runs: readonly ArchetypeRun[],
  archetype: ArchetypeId,
  sects: readonly SectId[],
): Gate {
  const totals = sects.map((sect) => wholeRunMedian(runs, archetype, sect));
  const gap = Math.max(...totals) / Math.min(...totals) - 1;
  return {
    name: `${archetype} school gap (p50 whole-run median)`,
    measured:
      `${pct(gap)} (` +
      sects.map((sect, i) => `${sect} ${secs(totals[i]!)}`).join(", ") +
      ")",
    limit: `<= ${pct(MAX_ARCHETYPE_SECT_GAP)}`,
    pass: gap <= MAX_ARCHETYPE_SECT_GAP,
  };
}

function dominanceGate(
  runs: readonly ArchetypeRun[],
  sectId: SectId,
): Gate {
  const [first, second] = STANDARD_ARCHETYPE_IDS.map((archetype) => ({
    archetype,
    total: wholeRunMedian(runs, archetype, sectId),
  })).sort((a, b) => a.total - b.total);
  const lead = second!.total / first!.total - 1;
  return {
    name: `Fastest standard archetype lead ${sectId}`,
    measured:
      `${first!.archetype} ${secs(first!.total)} vs ` +
      `${second!.archetype} ${secs(second!.total)} = ${pct(lead)}`,
    limit: `<= ${pct(MAX_ARCHETYPE_LEAD)}`,
    pass: lead <= MAX_ARCHETYPE_LEAD,
  };
}

function misbuildGates(
  runs: readonly ArchetypeRun[],
  archetype: ArchetypeId,
  sectId: SectId,
): Gate[] {
  const label = `${archetype} ${sectId}`;
  const own = select(runs, archetype, sectId);
  const all = extremeText(stageMedians(own));
  const reference = wholeRunMedian(runs, "balanced-meta", sectId);
  const total = wholeRunMedian(runs, archetype, sectId);
  const slowdown = total / reference - 1;
  return [
    deathGate(own, label),
    {
      name: `${label} slowest stage median (all profiles)`,
      measured: all.text,
      limit: `<= ${MAX_WAVE_SECONDS}s`,
      pass: all.high <= MAX_WAVE_SECONDS,
    },
    {
      name: `${label} slower than balanced-meta (p50 whole-run median)`,
      measured: `${secs(total)} vs ${secs(reference)} = ${pct(slowdown)}`,
      limit: `${pct(MISBUILD_SLOWDOWN.min)}-${pct(MISBUILD_SLOWDOWN.max)}`,
      pass:
        slowdown >= MISBUILD_SLOWDOWN.min &&
        slowdown <= MISBUILD_SLOWDOWN.max,
    },
  ];
}

export function evaluateArchetypeGates(
  runs: readonly ArchetypeRun[],
  sects: readonly SectId[],
): Gate[] {
  return [
    ...STANDARD_ARCHETYPE_IDS.flatMap((archetype) => [
      ...sects.flatMap((sect) => standardGates(runs, archetype, sect)),
      sectGapGate(runs, archetype, sects),
    ]),
    ...sects.map((sect) => dominanceGate(runs, sect)),
    ...MISBUILD_ARCHETYPE_IDS.flatMap((archetype) =>
      sects.flatMap((sect) => misbuildGates(runs, archetype, sect)),
    ),
  ];
}
