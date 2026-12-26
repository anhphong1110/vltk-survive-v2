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
import { createHuyenLoiContent } from "../../src/sim/index.ts";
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

    const { enemies, bosses } = createHuyenLoiContent();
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
    [15, 27_747, 1.63],
    [20, 56_463, 1.86],
    [25, 101_467, 2.08],
  ])("gives the wave %i boss %i HP", (wave, hp, scale) => {
    expect(bossStats(wave).totalHp).toBe(hp);
    expect(waveHp(wave, "boss")).toBe(hp);
    expect(dmgScale(wave)).toBeCloseTo(scale, 2);
  });

  test("tunes the final boss to about 155,000 HP with armor 32", () => {
    expect(bossStats(30).totalHp).toBeGreaterThan(154_000);
    expect(bossStats(30).totalHp).toBeLessThan(156_000);
    expect(dmgScale(30)).toBeCloseTo(2.31, 2);
    expect(B34_BOSSES[3]!.armor).toBe(32);
  });
});
