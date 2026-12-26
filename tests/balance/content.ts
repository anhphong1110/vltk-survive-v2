import { isBossWave } from "../../src/contracts/index.ts";
import {
  createFixtureContent,
  FIXTURE_HERO,
  FIXTURE_STATS,
} from "../../src/sim/index.ts";
import { powerCurveInjector } from "./injectors.ts";
import type { ContentPack } from "./types.ts";

export const fixturePack: ContentPack = {
  id: "t07-fixture",
  createContent: createFixtureContent,
  heroes: { huyenLoi: FIXTURE_HERO },
  baseStats: FIXTURE_STATS,
  smokeWaves: [1, 2, 3],
  fullWaves: [1, 2, 3],
  morphologyFor: (wave) => (isBossWave(wave) ? "boss" : "standard"),
  injector: powerCurveInjector,
};

export const activePack: ContentPack = fixturePack;
