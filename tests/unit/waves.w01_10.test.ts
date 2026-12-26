import { describe, expect, test } from "vitest";
import {
  validateWaveTableSpecs,
  WAVE_TABLES_01_10,
} from "../../src/data/index.ts";
import { createHuyenLoiContent } from "../../src/sim/index.ts";

describe("waves 1-10 data", () => {
  test("passes the wave table schema for stages 1 to 10", () => {
    expect(validateWaveTableSpecs(WAVE_TABLES_01_10)).toEqual([]);
    expect(WAVE_TABLES_01_10.map((table) => table.wave)).toEqual([
      1, 2, 3, 4, 5, 6, 7, 8, 9, 10,
    ]);
  });

  test("only names hostiles that the Huyen Loi run registers", () => {
    const { enemies, bosses } = createHuyenLoiContent();
    for (const { roster, bossId } of WAVE_TABLES_01_10) {
      for (const enemyId of roster) expect(enemies.has(enemyId)).toBe(true);
      if (bossId !== null) expect(bosses.has(bossId)).toBe(true);
    }
  });
});
