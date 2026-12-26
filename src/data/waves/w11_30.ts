import type { AffixId, EnemyId } from "../../contracts/enemies.ts";
import { ELITE_AFFIXES } from "../../contracts/enemies.ts";
import type { WaveTableSpec, WaveTuning } from "../schema/waves.ts";
import {
  P50_START_LEVELS_01_10,
  WAVE_TABLES_01_10,
  WAVE_TUNINGS_01_10,
} from "./w01_10.ts";
import { bossWave, densityWave } from "./waveEntries.ts";

const LINKED_AFFIXES: readonly AffixId[] = [
  "tanKhi",
  "hoGiap",
  "tocHanh",
  "phanTach",
  "hoaHoan",
  "lienKet",
];

const ZONE2_FULL: readonly EnemyId[] = [
  "enemy:dangDong",
  "enemy:monVe",
  "enemy:tanSu",
];
const ZONE3_FIRST: readonly EnemyId[] = ["enemy:tuyetLang"];
const ZONE3_EARLY: readonly EnemyId[] = [...ZONE3_FIRST, "enemy:thuongBang"];
const ZONE3_FULL: readonly EnemyId[] = [...ZONE3_EARLY, "enemy:hanVu"];
const ZONE4_EARLY: readonly EnemyId[] = ["enemy:hoaBinh", "enemy:thachMon"];
const ZONE4_FULL: readonly EnemyId[] = [...ZONE4_EARLY, "enemy:voNhan"];

export const P50_START_LEVELS_11_30: readonly number[] = [
  11, 12, 13, 14, 14, 16, 16, 17, 18, 19, 20, 21, 22, 22, 23, 24, 25, 26, 27,
  28,
];

function densityTuning(
  morphology: "swarm" | "standard" | "elite",
  firstWave: number,
  lastWave: number,
  hpScale: number,
  damageScale: number,
  targetAlive: number | null = null,
): WaveTuning {
  return {
    morphology,
    firstWave,
    lastWave,
    hpScale,
    damageScale,
    targetAlive,
  };
}

function bossTuning(
  wave: number,
  hpScale: number,
  damageScale: number,
): WaveTuning {
  return {
    morphology: "boss",
    firstWave: wave,
    lastWave: wave,
    hpScale,
    damageScale,
    targetAlive: null,
  };
}

const LOCKED_HP = 1;
const M30_HP_TO_155K = 0.9376;
const SWARM_TARGET_ALIVE = 40;

export const WAVE_TUNINGS_11_30: readonly WaveTuning[] = [
  densityTuning("swarm", 11, 14, 0.55, 0.5, SWARM_TARGET_ALIVE),
  densityTuning("swarm", 16, 19, 0.55, 0.25, SWARM_TARGET_ALIVE),
  densityTuning("swarm", 21, 23, 0.55, 0.2, SWARM_TARGET_ALIVE),
  densityTuning("swarm", 24, 29, 0.5, 0.1, SWARM_TARGET_ALIVE),
  densityTuning("standard", 11, 14, 0.85, 0.8),
  densityTuning("standard", 16, 19, 0.82, 0.45),
  densityTuning("standard", 21, 23, 0.82, 0.4),
  densityTuning("standard", 24, 29, 0.75, 0.15),
  densityTuning("elite", 11, 14, 0.85, 0.8),
  densityTuning("elite", 16, 19, 0.75, 0.35),
  densityTuning("elite", 21, 23, 0.7, 0.3),
  densityTuning("elite", 24, 29, 0.6, 0.1),
  bossTuning(15, LOCKED_HP, 0.65),
  bossTuning(20, LOCKED_HP, 0.3),
  bossTuning(25, LOCKED_HP, 0.18),
  bossTuning(30, M30_HP_TO_155K, 0.18),
];

export const WAVE_TABLES_11_30: readonly WaveTableSpec[] = [
  densityWave(11, ZONE2_FULL, LINKED_AFFIXES),
  densityWave(12, ZONE2_FULL, LINKED_AFFIXES),
  densityWave(13, ZONE2_FULL, LINKED_AFFIXES),
  densityWave(14, ZONE2_FULL, LINKED_AFFIXES),
  bossWave(15, "songDaoHuynhDe"),
  densityWave(16, ZONE3_FIRST, ELITE_AFFIXES),
  densityWave(17, ZONE3_EARLY, ELITE_AFFIXES),
  densityWave(18, ZONE3_FULL, ELITE_AFFIXES),
  densityWave(19, ZONE3_FULL, ELITE_AFFIXES),
  bossWave(20, "hanBangTruongLao"),
  densityWave(21, ZONE3_FULL, ELITE_AFFIXES),
  densityWave(22, ZONE3_FULL, ELITE_AFFIXES),
  densityWave(23, ZONE3_FULL, ELITE_AFFIXES),
  densityWave(24, ZONE4_EARLY, ELITE_AFFIXES),
  bossWave(25, "huyetMaTuongQuan"),
  densityWave(26, ZONE4_FULL, ELITE_AFFIXES),
  densityWave(27, ZONE4_FULL, ELITE_AFFIXES),
  densityWave(28, ZONE4_FULL, ELITE_AFFIXES),
  densityWave(29, ZONE4_FULL, ELITE_AFFIXES),
  bossWave(30, "voDienTongSu"),
];

export const P50_START_LEVELS_01_30: readonly number[] = [
  ...P50_START_LEVELS_01_10,
  ...P50_START_LEVELS_11_30,
];

export const WAVE_TUNINGS_01_30: readonly WaveTuning[] = [
  ...WAVE_TUNINGS_01_10,
  ...WAVE_TUNINGS_11_30,
];

export const WAVE_TABLES_01_30: readonly WaveTableSpec[] = [
  ...WAVE_TABLES_01_10,
  ...WAVE_TABLES_11_30,
];
