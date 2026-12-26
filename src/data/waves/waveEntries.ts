import type { AffixId, BossId, EnemyId } from "../../contracts/enemies.ts";
import { plannedMorphologies, type WaveTableSpec } from "../schema/waves.ts";

export function densityWave(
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

export function bossWave(wave: number, bossId: BossId): WaveTableSpec {
  return {
    wave,
    morphologies: plannedMorphologies(wave),
    roster: [],
    affixPool: [],
    bossId,
  };
}
