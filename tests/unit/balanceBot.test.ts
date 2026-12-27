import { describe, expect, it } from "vitest";
import {
  MAX_DPS_P90_TO_P25_RATIO,
  MAX_WAVE_SECONDS,
  MIN_WAVE_SECONDS,
  type PowerProfile,
} from "../../src/contracts/index.ts";
import { noGoldSpent } from "../../src/rules/actions.ts";
import { fixturePack, swarmPack } from "../balance/content.ts";
import { dpsRatio, findViolations, goldRatio } from "../balance/metrics.ts";
import { fullOptions, smokeOptions } from "../balance/options.ts";
import { runBalance } from "../balance/runner.ts";
import { SHOPPER_PROFILES } from "../balance/shopperProfiles.ts";
import type {
  BalanceResult,
  ContentPack,
  WaveOutcome,
  WaveStatus,
} from "../balance/types.ts";

function stages(first: number, last: number): number[] {
  return Array.from({ length: last - first + 1 }, (_, i) => first + i);
}

describe("headless balance bot", () => {
  it("runs the 3-wave fixture smoke deterministically in under 5s", () => {
    const start = performance.now();
    const result = runBalance(smokeOptions(fixturePack));
    expect(performance.now() - start).toBeLessThan(5000);
    expect(runBalance(smokeOptions(fixturePack))).toStrictEqual(result);

    expect(findViolations(result)).toEqual([]);
    expect(result.runs.map((run) => run.profile)).toEqual([
      "p25",
      "p50",
      "p90",
    ]);
    for (const run of result.runs) {
      expect(run.waves.map((wave) => wave.wave)).toEqual([1, 2, 3]);
      for (const wave of run.waves) {
        expect(wave.status).toBe("cleared");
        expect(wave.clearSeconds).toBeGreaterThanOrEqual(MIN_WAVE_SECONDS);
        expect(wave.clearSeconds).toBeLessThanOrEqual(MAX_WAVE_SECONDS);
      }
    }
    for (const wave of result.waves) {
      const ratio = dpsRatio(result, "huyenLoi", wave);
      expect(ratio).toBeGreaterThan(1);
      expect(ratio).toBeLessThanOrEqual(MAX_DPS_P90_TO_P25_RATIO + 1e-6);
    }
  });

  it("reports violations for gear injected through the pack hook", () => {
    const feeble: ContentPack = {
      ...fixturePack,
      createGear:
        ({ baseStats }) =>
        () => ({
          stats: { ...baseStats, damageMultiplier: 0.01 },
          modifiers: {
            ringBonus: null,
            tagBonuses: [],
            weaponElement: null,
          },
        }),
    };
    const result = runBalance({ ...smokeOptions(feeble), waves: [1] });

    expect(findViolations(result)).toEqual(
      expect.arrayContaining([expect.stringContaining("huyenLoi wave 1 p50")]),
    );
  });

  it("clears the swarm morphology of every stage that allows it", () => {
    const result = runBalance({
      ...fullOptions(swarmPack),
      seeds: [1, 2, 3],
      waves: stages(11, 30),
    });

    const fastBossClear = /wave (15|20|25|30) p90 seed \d+: clear time/;
    const violations = findViolations(result).filter(
      (violation) => !fastBossClear.test(violation),
    );

    expect(violations).toEqual([]);
  }, 180_000);

  it("clears all 30 stages with real gear within each spend cap", () => {
    const result = runBalance(smokeOptions());

    expect(result.waves).toEqual(stages(1, 30));
    expect(new Set(result.runs.map((run) => run.sectId))).toEqual(
      new Set(["huyenLoi", "lietHoa"]),
    );
    expect(findViolations(result)).toEqual([]);
    for (const run of result.runs) {
      const { spendCap } = SHOPPER_PROFILES[run.profile];
      expect(run.loadouts).toHaveLength(30);
      expect(goldRatio(run.waves.slice(4))).toBeGreaterThan(spendCap - 0.1);
      expect(goldRatio(run.waves.slice(4))).toBeLessThan(spendCap + 0.02);
    }
  }, 120_000);

  it("samples real-gear DPS per seed and keeps the worst ratio", () => {
    const result = runBalance({
      ...smokeOptions(),
      seeds: [1, 2],
      waves: [2],
    });
    const seeds = result.dps
      .filter((sample) => sample.sectId === "huyenLoi" && sample.profile === "p50")
      .map((sample) => sample.seed);
    expect(seeds).toEqual([1, 2]);

    const dps = result.dps.map((sample) => ({
      ...sample,
      dps: sample.profile === "p90" ? 100 + 20 * sample.seed : 100,
    }));
    expect(dpsRatio({ ...result, dps }, "huyenLoi", 2)).toBe(1.4);
    expect(dpsRatio({ ...result, dps: [] }, "huyenLoi", 2)).toBeNull();
  }, 60_000);

  it("holds every stage to the p50 and p25 clear targets", () => {
    const outcome = (
      wave: number,
      clearSeconds: number,
      status: WaveStatus = "cleared",
    ) => ({
      wave,
      status,
      clearSeconds,
      hpRatio: 1,
      goldCollected: 0,
      goldSpent: 0,
      goldUsable: 0,
    });
    const run = (profile: PowerProfile, waves: WaveOutcome[]) => ({
      seed: 1,
      sectId: "huyenLoi" as const,
      profile,
      loadouts: [],
      waves,
      economy: {
        goldEarned: 0,
        goldSpent: 0,
        bonusGold: 0,
        sinks: noGoldSpent(),
      },
    });
    const result: BalanceResult = {
      ...runBalance({ ...smokeOptions(fixturePack), waves: [1] }),
      waves: [1, 5],
      dps: [],
      runs: [
        run("p50", [outcome(1, 65), outcome(5, 65)]),
        run("p25", [outcome(1, 170), outcome(5, 90, "defeated")]),
      ],
    };

    expect(findViolations(result)).toEqual([
      expect.stringContaining("wave 5 p25 seed 1: hero died"),
      expect.stringContaining("wave 1: p50 median 65.0s"),
      expect.stringContaining("wave 1: p25 170.0s"),
    ]);
  });
});
