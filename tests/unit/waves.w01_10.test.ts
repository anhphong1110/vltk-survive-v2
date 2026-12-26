import { describe, expect, test } from "vitest";
import {
  validateWaveTableSpecs,
  WAVE_TABLES_01_10,
} from "../../src/data/index.ts";
import { waveBudget } from "../../src/rules/waveBudget.ts";
import { createHuyenLoiContent } from "../../src/sim/index.ts";
import { runWaveSpec } from "../../src/sim/run/waveSetup.ts";

describe("waves 1-10 data", () => {
  test("passes the wave table schema for stages 1 to 10", () => {
    expect(validateWaveTableSpecs(WAVE_TABLES_01_10)).toEqual([]);
    expect(WAVE_TABLES_01_10.map((table) => table.wave)).toEqual([
      1, 2, 3, 4, 5, 6, 7, 8, 9, 10,
    ]);
  });

  test("applies the locked stage tuning", () => {
    const table = (wave: number) => WAVE_TABLES_01_10[wave - 1]!;
    const hpRatio = (wave: number, morphology: "swarm" | "standard") =>
      runWaveSpec(table(wave), morphology).totalHp /
      waveBudget(wave, morphology).totalHp;
    const damageScale = (wave: number, morphology: "swarm" | "standard") =>
      runWaveSpec(table(wave), morphology).damageScale;
    expect(hpRatio(9, "swarm")).toBeCloseTo(0.6 * 0.78, 3);
    expect(hpRatio(9, "standard")).toBeCloseTo(0.78, 3);
    expect(hpRatio(1, "swarm")).toBeCloseTo(0.85, 3);
    expect(damageScale(8, "swarm")).toBeCloseTo(0.65 * 1.15, 10);
    expect(damageScale(8, "standard")).toBeCloseTo(1.15, 10);
    expect(damageScale(7, "swarm")).toBeCloseTo(0.65, 10);
  });

  test("only names hostiles that the Huyen Loi run registers", () => {
    const { enemies, bosses } = createHuyenLoiContent();
    for (const { roster, bossId } of WAVE_TABLES_01_10) {
      for (const enemyId of roster) expect(enemies.has(enemyId)).toBe(true);
      if (bossId !== null) expect(bosses.has(bossId)).toBe(true);
    }
  });
});
