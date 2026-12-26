import type { AffixId, BossId, EnemyId } from "../../contracts/enemies.ts";
import {
  plannedMorphologies,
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
