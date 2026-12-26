import { describe, expect, it } from "vitest";
import {
  MAX_DPS_P90_TO_P25_RATIO,
  MAX_WAVE_SECONDS,
  MIN_WAVE_SECONDS,
} from "../../src/contracts/index.ts";
import { fixturePack, swarmPack } from "../balance/content.ts";
import { dpsRatio, findViolations, goldRatio } from "../balance/metrics.ts";
import { fullOptions, smokeOptions } from "../balance/options.ts";
import { runBalance } from "../balance/runner.ts";
import type { ContentPack } from "../balance/types.ts";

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
      expect(goldRatio(run.waves)).toBeGreaterThan(0);
      expect(goldRatio(run.waves)).toBeLessThanOrEqual(1);
    }
    for (const wave of result.waves) {
      const ratio = dpsRatio(result, "huyenLoi", wave);
      expect(ratio).toBeGreaterThan(1);
      expect(ratio).toBeLessThanOrEqual(MAX_DPS_P90_TO_P25_RATIO + 1e-6);
    }
  });

  it("clears stages 11-30 with simulated gear within the time targets", () => {
    const result = runBalance({ ...smokeOptions(), waves: stages(11, 30) });

    expect(result.waves).toEqual(stages(11, 30));
    expect(findViolations(result)).toEqual([]);
  }, 60_000);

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

    expect(findViolations(result)).toEqual([]);
  }, 60_000);

  it("survives stages 1-10 with real shop and forge gear", () => {
    const result = runBalance({ ...smokeOptions(), waves: stages(1, 10) });

    for (const run of result.runs) {
      expect(run.realLoadouts).toHaveLength(10);
      expect(run.waves.map((wave) => wave.status)).toEqual(
        stages(1, 10).map(() => "cleared"),
      );
      expect(goldRatio(run.waves.slice(1))).toBeGreaterThan(0.75);
    }
    for (const wave of result.waves) {
      expect(dpsRatio(result, "huyenLoi", wave)).toBeLessThanOrEqual(
        MAX_DPS_P90_TO_P25_RATIO + 1e-6,
      );
    }
  }, 60_000);
});
