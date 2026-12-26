import { isBossWave } from "../../src/contracts/index.ts";
import { WAVE_TABLES_01_10, type WaveTableSpec } from "../../src/data/index.ts";
import {
  createFixtureContent,
  createHuyenLoiContent,
  FIXTURE_HERO,
  FIXTURE_STATS,
  RUN_BASE_STATS,
  startingHero,
} from "../../src/sim/index.ts";
import { powerCurveInjector } from "./injectors.ts";
import type { ContentPack } from "./types.ts";

const FIXTURE_WAVES = [1, 2, 3];

const fixtureTables: readonly WaveTableSpec[] = FIXTURE_WAVES.map((wave) => ({
  wave,
  morphologies: ["standard"],
  roster: ["enemy:fixtureChaser", "enemy:fixtureCaster"],
  affixPool: [],
  bossId: null,
}));

export const fixturePack: ContentPack = {
  id: "t07-fixture",
  createContent: createFixtureContent,
  heroes: { huyenLoi: FIXTURE_HERO },
  baseStats: FIXTURE_STATS,
  smokeWaves: FIXTURE_WAVES,
  fullWaves: FIXTURE_WAVES,
  waveTables: fixtureTables,
  morphologyFor: () => "standard",
  injector: powerCurveInjector,
};

const TEN_STAGES = WAVE_TABLES_01_10.map((table) => table.wave);

export const huyenLoiPack: ContentPack = {
  id: "huyen-loi-m1-m10",
  createContent: createHuyenLoiContent,
  heroes: { huyenLoi: startingHero("huyenLoi") },
  baseStats: RUN_BASE_STATS,
  smokeWaves: TEN_STAGES,
  fullWaves: TEN_STAGES,
  waveTables: WAVE_TABLES_01_10,
  morphologyFor: (wave) => {
    if (isBossWave(wave)) return "boss";
    return wave === 1 ? "swarm" : "standard";
  },
  injector: powerCurveInjector,
};

export const activePack: ContentPack = huyenLoiPack;
