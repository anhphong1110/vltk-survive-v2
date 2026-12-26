import { describe, expect, test } from "vitest";
import {
  ALL_ENEMIES,
  P50_START_LEVELS_01_30,
  validateWaveTableSpecs,
  WAVE_TABLES_01_30,
  WAVE_TABLES_11_30,
} from "../../src/data/index.ts";
import { createHuyenLoiContent } from "../../src/sim/index.ts";
import {
  defaultMorphology,
  runWaveSpec,
} from "../../src/sim/run/waveSetup.ts";

const FROM_11_TO_30 = Array.from({ length: 20 }, (_, index) => index + 11);

describe("waves 11-30 data", () => {
  test("passes the wave table schema", () => {
    expect(validateWaveTableSpecs(WAVE_TABLES_11_30)).toEqual([]);
    expect(validateWaveTableSpecs(WAVE_TABLES_01_30)).toEqual([]);
    expect(WAVE_TABLES_11_30.map(({ wave }) => wave)).toEqual(FROM_11_TO_30);
    expect(WAVE_TABLES_01_30).toHaveLength(30);
    expect(P50_START_LEVELS_01_30).toHaveLength(30);
  });

  test("puts a boss on every fifth wave", () => {
    const bosses = WAVE_TABLES_11_30.flatMap(({ wave, bossId }) =>
      bossId === null ? [] : [[wave, bossId]],
    );

    expect(bosses).toEqual([
      [15, "songDaoHuynhDe"],
      [20, "hanBangTruongLao"],
      [25, "huyetMaTuongQuan"],
      [30, "voDienTongSu"],
    ]);
  });

  test("only rosters enemies inside their wave range", () => {
    const specs = new Map(ALL_ENEMIES.map((spec) => [spec.id, spec]));
    for (const { wave, roster } of WAVE_TABLES_11_30) {
      for (const id of roster) {
        const spec = specs.get(id)!;
        expect(wave).toBeGreaterThanOrEqual(spec.firstWave);
        expect(wave).toBeLessThanOrEqual(spec.lastWave);
      }
    }
  });

  test("builds a registered run spec for every stage", () => {
    const { enemies, bosses } = createHuyenLoiContent();
    for (const table of WAVE_TABLES_01_30) {
      const spec = runWaveSpec(table, defaultMorphology(table));
      expect(spec.totalHp).toBeGreaterThan(0);
      for (const id of table.roster) expect(enemies.has(id)).toBe(true);
      if (table.bossId !== null) expect(bosses.has(table.bossId)).toBe(true);
    }
  });
});
