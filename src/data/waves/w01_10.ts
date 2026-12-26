import type { AffixId, BossId, EnemyId } from "../../contracts/enemies.ts";
import {
  plannedMorphologies,
  type WaveTuning,
  type WaveTableSpec,
} from "../schema/waves.ts";

const EARLY_AFFIXES: readonly AffixId[] = ["tanKhi", "hoGiap", "tocHanh"];
const LATE_AFFIXES: readonly AffixId[] = [
  ...EARLY_AFFIXES,
  "phanTach",
  "hoaHoan",
];

function densityWave(
  wave: number,
  roster: readonly EnemyId[],
  affixPool: readonly AffixId[] = [],
): WaveTableSpec {
  return {
    wave,
    morphologies: plannedMorphologies(wave),
    roster,
    affixPool,
    bossId: null,
  };
}

function bossWave(wave: number, bossId: BossId): WaveTableSpec {
  return {
    wave,
    morphologies: plannedMorphologies(wave),
    roster: [],
    affixPool: [],
    bossId,
  };
}

const ZONE1_EARLY: readonly EnemyId[] = ["enemy:cuocPhi", "enemy:noTruc"];
const ZONE1_FULL: readonly EnemyId[] = [...ZONE1_EARLY, "enemy:thietGiac"];
const ZONE2_EARLY: readonly EnemyId[] = ["enemy:dangDong", "enemy:monVe"];

export const P50_START_LEVELS_01_10: readonly number[] = [
  1, 3, 4, 5, 6, 7, 8, 8, 9, 10,
];

export const WAVE_TUNINGS_01_10: readonly WaveTuning[] = [
  {
    morphology: "swarm",
    firstWave: 1,
    lastWave: 1,
    hpScale: 0.85,
    damageScale: 1,
    targetAlive: null,
  },
  {
    morphology: "swarm",
    firstWave: 2,
    lastWave: 4,
    hpScale: 0.7,
    damageScale: 0.65,
    targetAlive: 40,
  },
  {
    morphology: "swarm",
    firstWave: 6,
    lastWave: 7,
    hpScale: 0.6,
    damageScale: 0.65,
    targetAlive: 40,
  },
  {
    morphology: "swarm",
    firstWave: 8,
    lastWave: 8,
    hpScale: 0.6,
    damageScale: 0.7475,
    targetAlive: 40,
  },
  {
    morphology: "swarm",
    firstWave: 9,
    lastWave: 9,
    hpScale: 0.468,
    damageScale: 0.65,
    targetAlive: 40,
  },
  {
    morphology: "standard",
    firstWave: 8,
    lastWave: 8,
    hpScale: 1,
    damageScale: 1.15,
    targetAlive: null,
  },
  {
    morphology: "elite",
    firstWave: 8,
    lastWave: 8,
    hpScale: 1,
    damageScale: 1.15,
    targetAlive: null,
  },
  {
    morphology: "standard",
    firstWave: 9,
    lastWave: 9,
    hpScale: 0.78,
    damageScale: 1,
    targetAlive: null,
  },
  {
    morphology: "elite",
    firstWave: 9,
    lastWave: 9,
    hpScale: 0.78,
    damageScale: 1,
    targetAlive: null,
  },
  {
    morphology: "boss",
    firstWave: 10,
    lastWave: 10,
    hpScale: 0.85,
    damageScale: 0.85,
    targetAlive: null,
  },
];

export const WAVE_TABLES_01_10: readonly WaveTableSpec[] = [
  densityWave(1, ["enemy:cuocPhi"]),
  densityWave(2, ZONE1_EARLY),
  densityWave(3, ZONE1_FULL, EARLY_AFFIXES),
  densityWave(4, ZONE1_FULL, EARLY_AFFIXES),
  bossWave(5, "traiChuHacLam"),
  densityWave(6, ZONE1_FULL, EARLY_AFFIXES),
  densityWave(7, ZONE1_FULL, EARLY_AFFIXES),
  densityWave(8, ZONE2_EARLY, LATE_AFFIXES),
  densityWave(9, [...ZONE2_EARLY, "enemy:tanSu"], LATE_AFFIXES),
  bossWave(10, "hongDangNuongTu"),
];
