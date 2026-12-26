import { isBossWave, type WaveMorphology } from "../../src/contracts/index.ts";
import { WAVE_TABLES_01_30, type WaveTableSpec } from "../../src/data/index.ts";
import {
  createFixtureContent,
  createGameContent,
  createSimulatedGear,
  FIXTURE_HERO,
  FIXTURE_STATS,
  RUN_BASE_STATS,
  startingHero,
} from "../../src/sim/index.ts";
import type { ContentPack, GearFactory } from "./types.ts";

const FIXTURE_WAVES = [1, 2, 3];

const powerCurveGear: GearFactory = ({ content, ...options }) =>
  createSimulatedGear(content, options);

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
  createGear: powerCurveGear,
  realGearLastWave: 0,
};

const ALL_STAGES = WAVE_TABLES_01_30.map((table) => table.wave);

function plannedRoute(wave: number): WaveMorphology {
  if (isBossWave(wave)) return "boss";
  return wave === 1 ? "swarm" : "standard";
}

function swarmRoute(wave: number): WaveMorphology {
  const { morphologies } = WAVE_TABLES_01_30[wave - 1]!;
  return morphologies.includes("swarm") ? "swarm" : plannedRoute(wave);
}

export const campaignPack: ContentPack = {
  id: "campaign-m1-m30",
  createContent: createGameContent,
  heroes: {
    huyenLoi: startingHero("huyenLoi"),
    lietHoa: startingHero("lietHoa"),
  },
  baseStats: RUN_BASE_STATS,
  smokeWaves: ALL_STAGES,
  fullWaves: ALL_STAGES,
  waveTables: WAVE_TABLES_01_30,
  morphologyFor: plannedRoute,
  createGear: powerCurveGear,
  realGearLastWave: 10,
};

export const swarmPack: ContentPack = {
  ...campaignPack,
  id: "campaign-m1-m30-swarm",
  morphologyFor: swarmRoute,
};

export const activePack: ContentPack = campaignPack;
