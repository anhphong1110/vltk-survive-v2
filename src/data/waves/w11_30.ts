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

const SWARM_TARGET_ALIVE = 40;
const ZONE2_SWARM_DAMAGE = 0.8;
const ZONE2_DAMAGE = 0.92;
const ZONE3_EARLY_DAMAGE = 0.6;
const ZONE3_LATE_DAMAGE = 0.55;
const ZONE4_DAMAGE = 0.18;

export const WAVE_TUNINGS_11_30: readonly WaveTuning[] = [
  densityTuning("swarm", 11, 14, 0.51, ZONE2_SWARM_DAMAGE, SWARM_TARGET_ALIVE),
  densityTuning("swarm", 16, 19, 0.53, ZONE3_EARLY_DAMAGE, SWARM_TARGET_ALIVE),
  densityTuning("swarm", 21, 23, 0.52, ZONE3_LATE_DAMAGE, SWARM_TARGET_ALIVE),
  densityTuning("swarm", 24, 29, 0.41, ZONE4_DAMAGE, SWARM_TARGET_ALIVE),
  densityTuning("standard", 11, 14, 0.77, ZONE2_DAMAGE),
  densityTuning("standard", 16, 19, 0.78, ZONE3_EARLY_DAMAGE),
  densityTuning("standard", 21, 23, 0.77, ZONE3_LATE_DAMAGE),
  densityTuning("standard", 24, 29, 0.63, ZONE4_DAMAGE),
  densityTuning("elite", 11, 14, 0.77, ZONE2_DAMAGE),
  densityTuning("elite", 16, 19, 0.72, ZONE3_EARLY_DAMAGE),
  densityTuning("elite", 21, 23, 0.66, ZONE3_LATE_DAMAGE),
  densityTuning("elite", 24, 29, 0.5, ZONE4_DAMAGE),
  bossTuning(15, 0.879, ZONE3_EARLY_DAMAGE),
  bossTuning(20, 0.58, 0.22),
  bossTuning(25, 0.45, ZONE4_DAMAGE),
  bossTuning(30, 0.568, 0.25),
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
