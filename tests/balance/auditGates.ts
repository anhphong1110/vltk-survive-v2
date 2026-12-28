import {
  GOLD_SINKS,
  isBossWave,
  MAX_DPS_P90_TO_P25_RATIO,
  MAX_WAVE_SECONDS,
  MIN_WAVE_SECONDS,
  POWER_PROFILES,
  TOTAL_WAVES,
  type GoldSink,
  type PowerProfile,
} from "../../src/contracts/index.ts";
import {
  cumulativeGoldBudget,
  usableGold,
} from "../../src/rules/economy.ts";
import { worstCaseBonusGold, worstCaseEventGold } from "./eventGold.ts";
import {
  dpsRatio,
  MAX_AUDIT_SECT_GAP,
  MAX_P25_CLEAR_SECONDS,
  median,
  medianRunSeconds,
  NORMAL_P50_TARGET,
  outcomesFor,
  P50_RUN_COMBAT_SECONDS,
  RATIO_TOLERANCE,
  sectGap,
} from "./metrics.ts";
import { permanentStartDifferences, relicSidegrades } from "./powerCreep.ts";
import type { BalanceResult, CampaignRun } from "./types.ts";

export interface Gate {
  readonly name: string;
  readonly measured: string;
  readonly limit: string;
  readonly pass: boolean;
}

const MAX_TOTAL_GOLD = 11_895;
const BONUS_GOLD_ALLOWANCE = 650;
const MAX_UNCONSTRAINED_POTION_SHARE = 0.2;
const MIN_UNCONSTRAINED_REFORGE_SHARE = 0.05;
const P50_USABLE_GOLD = 9605;
const MIN_P50_SPEND_RATIO = 0.9;
const INTERSTAGE_SECONDS = { min: 8 * 60, max: 12 * 60 } as const;

const SINK_SHARE_RANGES: Readonly<
  Record<GoldSink, { readonly min: number; readonly max: number }>
> = {
  gear: { min: 0.3, max: 0.4 },
  enhance: { min: 0.25, max: 0.35 },
  gem: { min: 0.12, max: 0.2 },
  potion: { min: 0.1, max: 0.18 },
  reforge: { min: 0.05, max: 0.12 },
  event: { min: 0, max: 0.08 },
};

const pct = (ratio: number): string => `${(ratio * 100).toFixed(1)}%`;
const secs = (seconds: number): string => `${seconds.toFixed(1)}s`;
const sum = (values: readonly number[]): number =>
  values.reduce((total, value) => total + value, 0);

function gate(
  name: string,
  measured: string,
  limit: string,
  pass: boolean,
): Gate {
  return { name, measured, limit, pass };
}

export function formatGate({ name, measured, limit, pass }: Gate): string {
  return `${pass ? "PASS" : "FAIL"}  ${name}: ${measured}  [limit ${limit}]`;
}

function powerCreepGates(): Gate[] {
  const differences = permanentStartDifferences();
  const { total, sidegrades } = relicSidegrades();
  return [
    gate(
      "Permanent stats from CodexSave + MetaSave",
      `${differences.length} differences ${differences.join(", ")}`.trim(),
      "0",
      differences.length === 0,
    ),
    gate(
      "Relics that are sidegrades",
      `${sidegrades}/${total}`,
      "5/5",
      total === 5 && sidegrades === total,
    ),
  ];
}

function goldGates(result: BalanceResult): Gate[] {
  const budget = cumulativeGoldBudget();
  const earned = Math.max(...result.runs.map((run) => run.economy.goldEarned));
  const usable = usableGold();
  const p50 = p50Runs(result);
  const spent = median(p50.map((run) => run.waves.at(-1)!.goldSpent));
  return [
    gate(
      "30-stage wave/combat gold",
      `budget ${budget}g, bot max ${earned}g`,
      `<= ${MAX_TOTAL_GOLD}g`,
      budget <= MAX_TOTAL_GOLD && earned <= MAX_TOTAL_GOLD,
    ),
    ...bonusGoldGates(result),
    gate("p50 usable gold", `${usable}g`, "9605g", usable === P50_USABLE_GOLD),
    gate(
      "p50 spend ratio (median run)",
      `${spent}g net spent = ${pct(spent / usable)}`,
      `>= ${pct(MIN_P50_SPEND_RATIO)}`,
      spent / usable >= MIN_P50_SPEND_RATIO,
    ),
  ];
}

function p50Runs(result: BalanceResult): CampaignRun[] {
  return result.runs.filter((run) => run.profile === "p50");
}

function bonusGoldGates(result: BalanceResult): Gate[] {
  const received = Math.max(
    ...result.runs.map((run) => run.economy.bonusGold),
  );
  const worst = worstCaseBonusGold();
  const limit = `<= ~${BONUS_GOLD_ALLOWANCE}g (GDD §5.1)`;
  return [
    gate(
      "Route + event bonus gold received",
      `bot max ${received}g`,
      limit,
      received <= BONUS_GOLD_ALLOWANCE,
    ),
    gate(
      "Worst-case route + event bonus gold",
      `${worst}g`,
      limit,
      worst <= BONUS_GOLD_ALLOWANCE,
    ),
  ];
}

function pooledShare(runs: readonly CampaignRun[], sink: GoldSink): number {
  const spent = sum(runs.map((run) => run.economy.sinks[sink]));
  const all = sum(
    runs.flatMap((run) => GOLD_SINKS.map((id) => run.economy.sinks[id])),
  );
  return spent / all;
}

export function describeSinkShares(runs: readonly CampaignRun[]): string {
  return GOLD_SINKS.map(
    (sink) => `${sink} ${pct(pooledShare(runs, sink))}`,
  ).join(", ");
}

function sinkGates(result: BalanceResult): Gate[] {
  const runs = p50Runs(result);
  const shares = GOLD_SINKS.map((sink) => {
    const { min, max } = SINK_SHARE_RANGES[sink];
    const share = pooledShare(runs, sink);
    const perRun = runs.map((run) => pooledShare([run], sink));
    return gate(
      `Sink share (feasibility plan): ${sink}`,
      `pooled ${pct(share)} ` +
        `(per run ${pct(Math.min(...perRun))}-${pct(Math.max(...perRun))})`,
      sink === "event" ? `<= ${pct(max)}` : `${pct(min)}-${pct(max)}`,
      share >= min && share <= max,
    );
  });
  const worstEvent = worstCaseEventGold() / usableGold();
  return [
    ...shares,
    gate(
      "Worst-case event gold / usable",
      pct(worstEvent),
      `<= ${pct(SINK_SHARE_RANGES.event.max)}`,
      worstEvent <= SINK_SHARE_RANGES.event.max,
    ),
  ];
}

interface Sample {
  readonly value: number;
  readonly where: string;
}

function extreme(samples: readonly Sample[], pick: "min" | "max"): Sample {
  return samples.reduce((best, sample) =>
    (pick === "max" ? sample.value > best.value : sample.value < best.value)
      ? sample
      : best,
  );
}

function dpsGate(result: BalanceResult): Gate {
  const ratios = result.sects.flatMap((sectId) =>
    result.waves.flatMap((wave) => {
      const value = dpsRatio(result, sectId, wave);
      return value === null ? [] : [{ value, where: `${sectId} M${wave}` }];
    }),
  );
  const worst = extreme(ratios, "max");
  return gate(
    "DPS p90/p25 (worst stage/seed)",
    `${worst.value.toFixed(3)} (${worst.where})`,
    `<= ${MAX_DPS_P90_TO_P25_RATIO.toFixed(2)}`,
    worst.value <= MAX_DPS_P90_TO_P25_RATIO + RATIO_TOLERANCE,
  );
}

function clearSamples(
  result: BalanceResult,
  profile: PowerProfile,
): Sample[] {
  return result.runs
    .filter((run) => run.profile === profile)
    .flatMap(({ sectId, seed, waves }) =>
      waves.map((outcome) => ({
        value: outcome.clearSeconds,
        where: `${sectId} M${outcome.wave} seed ${seed}`,
      })),
    );
}

function clearRangeGates(result: BalanceResult): Gate[] {
  return POWER_PROFILES.map((profile) => {
    const samples = clearSamples(result, profile);
    const low = extreme(samples, "min");
    const high = extreme(samples, "max");
    return gate(
      `Clear time ${profile} (all stages/seeds)`,
      `${secs(low.value)} (${low.where}) .. ` +
        `${secs(high.value)} (${high.where})`,
      `${MIN_WAVE_SECONDS}-${MAX_WAVE_SECONDS}s`,
      low.value >= MIN_WAVE_SECONDS && high.value <= MAX_WAVE_SECONDS,
    );
  });
}

function normalP50Gate(result: BalanceResult): Gate {
  const { firstWave, lastWave, minSeconds, maxSeconds } = NORMAL_P50_TARGET;
  const medians = result.sects.flatMap((sectId) =>
    result.waves
      .filter((w) => w >= firstWave && w <= lastWave && !isBossWave(w))
      .map((wave) => ({
        value: median(
          outcomesFor(result, sectId, "p50", wave).map((o) => o.clearSeconds),
        ),
        where: `${sectId} M${wave}`,
      })),
  );
  const low = extreme(medians, "min");
  const high = extreme(medians, "max");
  return gate(
    "Normal stages p50 median",
    `${secs(low.value)} (${low.where}) .. ` +
      `${secs(high.value)} (${high.where})`,
    `${minSeconds}-${maxSeconds}s`,
    low.value >= minSeconds && high.value <= maxSeconds,
  );
}

function p25CeilingGate(result: BalanceResult): Gate {
  const high = extreme(clearSamples(result, "p25"), "max");
  return gate(
    "Slowest p25 stage",
    `${secs(high.value)} (${high.where})`,
    `<= ${MAX_P25_CLEAR_SECONDS}s`,
    high.value <= MAX_P25_CLEAR_SECONDS,
  );
}

function durationGates(result: BalanceResult): Gate[] {
  const { min, max } = P50_RUN_COMBAT_SECONDS;
  return result.sects.map((sectId) => {
    const combat = medianRunSeconds(result, sectId);
    const perRun = p50Runs(result)
      .filter((run) => run.sectId === sectId)
      .map((run) => sum(run.waves.map((wave) => wave.clearSeconds)));
    const total = [
      (combat + INTERSTAGE_SECONDS.min) / 60,
      (combat + INTERSTAGE_SECONDS.max) / 60,
    ];
    return gate(
      `Whole-run duration ${sectId}`,
      `combat median ${secs(combat)} (${(combat / 60).toFixed(1)} min), ` +
        `range ${secs(Math.min(...perRun))}-${secs(Math.max(...perRun))}, ` +
        `run ${total[0]!.toFixed(1)}-${total[1]!.toFixed(1)} min`,
      `combat ${min}-${max}s (run 52-66 min)`,
      result.waves.length === TOTAL_WAVES && combat >= min && combat <= max,
    );
  });
}

function sectGapGate(result: BalanceResult): Gate {
  const gap = sectGap(result) ?? Infinity;
  return gate(
    "School gap (p50 whole-run median)",
    pct(gap),
    `<= ${pct(MAX_AUDIT_SECT_GAP)}`,
    gap <= MAX_AUDIT_SECT_GAP,
  );
}

function deathGates(result: BalanceResult): Gate[] {
  const failures = (profile: PowerProfile): number =>
    result.runs
      .filter((run) => run.profile === profile)
      .flatMap((run) => run.waves)
      .filter((outcome) => outcome.status !== "cleared").length;
  const campaigns = result.seeds.length * result.sects.length;
  return POWER_PROFILES.map((profile) => {
    const count = failures(profile);
    return gate(
      `Deaths/failed stages ${profile}`,
      `${count} across ${campaigns} campaigns x ${result.waves.length} stages`,
      "0",
      count === 0,
    );
  });
}

function unconstrainedGates(runs: readonly CampaignRun[]): Gate[] {
  const measure = (sink: GoldSink): { share: number; text: string } => {
    const share = pooledShare(runs, sink);
    const perRun = runs.map((run) => pooledShare([run], sink));
    return {
      share,
      text:
        `pooled ${pct(share)} across ${runs.length} runs ` +
        `(per run ${pct(Math.min(...perRun))}-${pct(Math.max(...perRun))})`,
    };
  };
  const potion = measure("potion");
  const reforge = measure("reforge");
  return [
    gate(
      "Unconstrained p50 (sinkPlan: null, swapsElements: true) potion share",
      potion.text,
      `<= ${pct(MAX_UNCONSTRAINED_POTION_SHARE)}`,
      potion.share <= MAX_UNCONSTRAINED_POTION_SHARE,
    ),
    gate(
      "Unconstrained p50 (sinkPlan: null, swapsElements: true) reforge share",
      reforge.text,
      `>= ${pct(MIN_UNCONSTRAINED_REFORGE_SHARE)}`,
      reforge.share >= MIN_UNCONSTRAINED_REFORGE_SHARE,
    ),
  ];
}

export function evaluateGates(
  result: BalanceResult,
  unconstrained: readonly CampaignRun[],
): Gate[] {
  return [
    ...powerCreepGates(),
    ...goldGates(result),
    ...sinkGates(result),
    ...unconstrainedGates(unconstrained),
    dpsGate(result),
    ...clearRangeGates(result),
    normalP50Gate(result),
    p25CeilingGate(result),
    ...durationGates(result),
    sectGapGate(result),
    ...deathGates(result),
  ];
}
