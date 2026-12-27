import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, test } from "vitest";
import {
  MAX_WAVE_SECONDS,
  MIN_WAVE_SECONDS,
  POWER_PROFILES,
  SECTS,
  TOTAL_WAVES,
  type GoldSpentBySink,
  type PowerProfile,
  type SectId,
} from "../../src/contracts/index.ts";
import { evaluateGates } from "../balance/auditGates.ts";
import type {
  BalanceResult,
  CampaignRun,
  WaveStatus,
} from "../balance/types.ts";

const SRC = join(import.meta.dirname, "../../src");
const THEME = "ui/styles/theme.css";
const MAX_FILE_LINES = 500;
const HARDCODED_COLOR = /#[0-9a-f]{3,8}\b|\b(?:rgba?|hsla?)\(/i;

function sourceFiles(): string[] {
  return readdirSync(SRC, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => relative(SRC, join(entry.parentPath, entry.name)));
}

function linesOf(file: string): string[] {
  return readFileSync(join(SRC, file), "utf8").trimEnd().split("\n");
}

const SEEDS = [1, 2, 3];
const WAVES = Array.from({ length: TOTAL_WAVES }, (_, index) => index + 1);
const RUN_SECONDS = 2940;
const PASSING_SINKS: GoldSpentBySink = {
  gear: 350,
  enhance: 300,
  gem: 160,
  potion: 130,
  reforge: 60,
  event: 0,
};

interface Fixture {
  seconds(run: CampaignRun, wave: number): number;
  status(run: CampaignRun, wave: number): WaveStatus;
  netSpent: number;
  earned: number;
  bonusGold: number;
  sinks: GoldSpentBySink;
  p90Dps: number;
  unconstrainedSinks: GoldSpentBySink;
}

const PASSING: Fixture = {
  seconds: () => RUN_SECONDS / TOTAL_WAVES,
  status: () => "cleared",
  netSpent: 8645,
  earned: 11_895,
  bonusGold: 650,
  sinks: PASSING_SINKS,
  p90Dps: 170,
  unconstrainedSinks: { ...PASSING_SINKS, potion: 200, reforge: 50, gem: 100 },
};

function campaignRun(
  fixture: Fixture,
  sectId: SectId,
  profile: PowerProfile,
  seed: number,
): CampaignRun {
  const run: CampaignRun = {
    seed,
    sectId,
    profile,
    loadouts: [],
    waves: [],
    economy: {
      goldEarned: fixture.earned,
      goldSpent: 20_000,
      bonusGold: fixture.bonusGold,
      sinks: fixture.sinks,
    },
  };
  const waves = WAVES.map((wave) => ({
    wave,
    status: fixture.status(run, wave),
    clearSeconds: fixture.seconds(run, wave),
    hpRatio: 1,
    goldCollected: 0,
    goldSpent: wave === TOTAL_WAVES ? fixture.netSpent : 0,
    goldUsable: 0,
  }));
  return { ...run, waves };
}

function failedGates(change: Partial<Fixture>): string[] {
  const fixture = { ...PASSING, ...change };
  const cases = SECTS.flatMap((sectId) =>
    POWER_PROFILES.flatMap((profile) =>
      SEEDS.map((seed) => ({ sectId, profile, seed })),
    ),
  );
  const result: BalanceResult = {
    mode: "full",
    packId: "synthetic",
    realGearLastWave: TOTAL_WAVES,
    seeds: SEEDS,
    waves: WAVES,
    sects: SECTS,
    skippedWaves: [],
    skippedSects: [],
    runs: cases.map(({ sectId, profile, seed }) =>
      campaignRun(fixture, sectId, profile, seed),
    ),
    dps: cases.flatMap(({ sectId, profile, seed }) =>
      WAVES.map((wave) => ({
        sectId,
        wave,
        profile,
        seed,
        dps: profile === "p90" ? fixture.p90Dps : 100,
      })),
    ),
    rawDps: [],
  };
  const unconstrained = SECTS.map((sectId) => {
    const run = campaignRun(fixture, sectId, "p50", 1);
    const economy = { ...run.economy, sinks: fixture.unconstrainedSinks };
    return { ...run, economy };
  });
  return evaluateGates(result, unconstrained)
    .filter((gate) => !gate.pass)
    .map((gate) => gate.name);
}

function stageAt(
  profile: PowerProfile,
  seconds: number,
): Fixture["seconds"] {
  return (run, wave) =>
    run.profile === profile && wave === 1
      ? seconds
      : PASSING.seconds(run, wave);
}

function runTotals(total: (sectId: SectId) => number): Fixture["seconds"] {
  return (run) => total(run.sectId) / TOTAL_WAVES;
}

const DURATIONS = SECTS.map((sectId) => `Whole-run duration ${sectId}`);

describe("audit gate failures", () => {
  test("the baseline fixture passes every blocking gate", () => {
    expect(failedGates({})).toEqual([]);
  });

  test.each<[string, Partial<Fixture>, string[]]>([
    ["wave gold", { earned: 11_896 }, ["30-stage wave/combat gold"]],
    [
      "bonus gold",
      { bonusGold: 651 },
      ["Route + event bonus gold received"],
    ],
    [
      "unconstrained potion share",
      {
        unconstrainedSinks: {
          ...PASSING.unconstrainedSinks,
          potion: 201,
          gem: 99,
        },
      },
      ["Unconstrained p50 (sinkPlan: null, swapsElements: true) potion share"],
    ],
    [
      "unconstrained reforge share",
      {
        unconstrainedSinks: {
          ...PASSING.unconstrainedSinks,
          reforge: 49,
          gem: 101,
        },
      },
      ["Unconstrained p50 (sinkPlan: null, swapsElements: true) reforge share"],
    ],
    ["net spend", { netSpent: 8644 }, ["p50 spend ratio (median run)"]],
    [
      "sink share",
      { sinks: { ...PASSING_SINKS, gear: 401, enhance: 249 } },
      [
        "Sink share (feasibility plan): gear",
        "Sink share (feasibility plan): enhance",
      ],
    ],
    ["DPS spread", { p90Dps: 170.1 }, ["DPS p90/p25 (worst stage/seed)"]],
    [
      "short stage",
      { seconds: stageAt("p90", MIN_WAVE_SECONDS - 0.1) },
      ["Clear time p90 (all stages/seeds)"],
    ],
    [
      "long stage",
      { seconds: stageAt("p90", MAX_WAVE_SECONDS + 0.1) },
      ["Clear time p90 (all stages/seeds)"],
    ],
    [
      "slow p25 stage",
      { seconds: stageAt("p25", 165.1) },
      ["Slowest p25 stage"],
    ],
    ["short run", { seconds: runTotals(() => 2639) }, DURATIONS],
    ["long run", { seconds: runTotals(() => 3241) }, DURATIONS],
    [
      "school gap",
      {
        seconds: runTotals((sectId) => (sectId === SECTS[0] ? 2700 : 2973)),
      },
      ["School gap (p50 whole-run median)"],
    ],
    [
      "p25 death",
      {
        status: (run, wave) =>
          run.profile === "p25" && run.seed === 1 && wave === 1
            ? "defeated"
            : "cleared",
      },
      ["Deaths/failed stages p25"],
    ],
  ])("rejects %s just past its limit", (_, change, failed) => {
    expect(failedGates(change)).toEqual(failed);
  });
});

describe("source audit", () => {
  test("every file in src stays within the line limit", () => {
    const oversized = sourceFiles()
      .map((file) => ({ file, lines: linesOf(file).length }))
      .filter(({ lines }) => lines > MAX_FILE_LINES);
    expect(oversized).toEqual([]);
  });

  test("ui colors come only from theme tokens", () => {
    const uiFiles = sourceFiles().filter(
      (file) =>
        (file.startsWith("ui/") || file.startsWith("debug/ui/")) &&
        file !== THEME,
    );
    expect(uiFiles).toContain("ui/hud/hud.css");
    expect(uiFiles).toContain("debug/ui/debug.css");
    const hardcoded = uiFiles.flatMap((file) =>
      linesOf(file).flatMap((line, index) =>
        HARDCODED_COLOR.test(line) ? [`${file}:${index + 1}`] : [],
      ),
    );
    expect(hardcoded).toEqual([]);
  });

  test("view-model color tokens are all defined in the theme", () => {
    const theme = linesOf(THEME).join("\n");
    const undefinedTokens = sourceFiles()
      .filter((file) => file.startsWith("view-models/"))
      .flatMap((file) => [
        ...linesOf(file).join("\n").matchAll(/var\((--[\w-]+)\)/g),
      ])
      .map(([, token]) => token)
      .filter((token) => !theme.includes(`${token}:`));
    expect(undefinedTokens).toEqual([]);
  });
});
