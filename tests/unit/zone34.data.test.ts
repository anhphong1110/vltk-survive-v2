import { describe, expect, test } from "vitest";
import {
  BOSS_SPECS,
  dmgScale,
  waveHp,
} from "../../src/contracts/index.ts";
import {
  ALL_BOSSES,
  ALL_ENEMIES,
  B34_BOSSES,
  validateBossSpecs,
  validateEnemySpecs,
  WAVE_TABLES_01_30,
  ZONE34_ENEMIES,
} from "../../src/data/index.ts";
import { createGameContent } from "../../src/sim/index.ts";
import { runWaveSpec } from "../../src/sim/run/waveSetup.ts";

const ENEMY_IDS = [
  "enemy:tuyetLang",
  "enemy:thuongBang",
  "enemy:hanVu",
  "enemy:hoaBinh",
  "enemy:thachMon",
  "enemy:voNhan",
] as const;
const BOSS_IDS = [
  "songDaoHuynhDe",
  "hanBangTruongLao",
  "huyetMaTuongQuan",
  "voDienTongSu",
] as const;

function bossStats(wave: number) {
  return runWaveSpec(WAVE_TABLES_01_30[wave - 1]!, "boss");
}

describe("zone 3-4 data", () => {
  test("passes the runtime schema validators", () => {
    expect(validateEnemySpecs(ZONE34_ENEMIES)).toEqual([]);
    expect(validateBossSpecs(B34_BOSSES)).toEqual([]);
    expect(ZONE34_ENEMIES.map(({ id }) => id)).toEqual(ENEMY_IDS);
    expect(B34_BOSSES.map(({ id }) => id)).toEqual(BOSS_IDS);
  });

  test("completes the roster of twelve enemies and six bosses", () => {
    expect(validateEnemySpecs(ALL_ENEMIES)).toEqual([]);
    expect(validateBossSpecs(ALL_BOSSES)).toEqual([]);
    expect(ALL_ENEMIES).toHaveLength(12);
    expect(ALL_BOSSES.map(({ wave }) => wave)).toEqual([5, 10, 15, 20, 25, 30]);

    const { enemies, bosses } = createGameContent();
    expect(enemies.all()).toHaveLength(12);
    expect(bosses.all()).toHaveLength(6);
  });

  test("makes the oil jar a bomber", () => {
    const hoaBinh = ZONE34_ENEMIES.find(({ id }) => id === "enemy:hoaBinh");
    expect(hoaBinh?.archetype).toBe("bomber");
  });

  test("matches the boss schedule contract", () => {
    for (const boss of B34_BOSSES) {
      expect(boss.wave).toBe(BOSS_SPECS[boss.id].wave);
      const { element } = BOSS_SPECS[boss.id];
      if (element !== "shifting") {
        expect(boss.phases[0]!.element).toBe(element);
      }
    }
  });

  test.each([
    [15, 32_016, 32_016, 1.63],
    [20, 48_397, 30_006, 1.86],
    [25, 69_294, 33_261, 2.08],
    [30, 95_220, 55_228, 2.31],
  ])(
    "derives the wave %i boss from the anchors and stage tuning",
    (wave, anchored, tuned, scale) => {
      expect(waveHp(wave, "boss")).toBe(anchored);
      expect(bossStats(wave).totalHp).toBe(tuned);
      expect(dmgScale(wave)).toBeCloseTo(scale, 2);
    },
  );

  test("keeps the final boss armor at 32", () => {
    expect(B34_BOSSES[3]!.armor).toBe(32);
  });
});
