import {
  BOSS_SPECS,
  DENSITY_MORPHOLOGIES,
  OPENING_MORPHOLOGIES,
  isBossWave,
  type AffixId,
  type BossId,
  type EnemyId,
  type WaveMorphology,
} from "../../contracts/index.ts";
import { childPath, type Report } from "./issues.ts";
import { affixRule, bossRule, enemyIdRule, waveRule } from "./references.ts";
import {
  nullable,
  object,
  oneOf,
  refine,
  toListValidator,
  toValidator,
  uniqueList,
  uniquePool,
} from "./rules.ts";

export interface WaveTableSpec {
  readonly wave: number;
  readonly morphologies: readonly WaveMorphology[];
  readonly roster: readonly EnemyId[];
  readonly affixPool: readonly AffixId[];
  readonly bossId: BossId | null;
}

export interface WaveTuning {
  readonly morphology: WaveMorphology;
  readonly firstWave: number;
  readonly lastWave: number;
  readonly hpScale: number;
  readonly damageScale: number;
  readonly targetAlive: number | null;
}

export function plannedMorphologies(wave: number): readonly WaveMorphology[] {
  if (isBossWave(wave)) return ["boss"];
  const opening = OPENING_MORPHOLOGIES[wave - 1];
  return opening === undefined ? DENSITY_MORPHOLOGIES : [opening];
}

function inspectMorphologies(
  table: WaveTableSpec,
  path: string,
  report: Report,
): void {
  const allowed = plannedMorphologies(table.wave);
  const matches =
    table.morphologies.length === allowed.length &&
    allowed.every((morphology) => table.morphologies.includes(morphology));
  if (!matches) {
    report(
      childPath(path, "morphologies"),
      "contractMismatch",
      `wave ${table.wave} uses ${allowed.join(", ")}`,
    );
  }
}

function inspectBossWave(
  table: WaveTableSpec,
  path: string,
  report: Report,
): void {
  const expected =
    Object.entries(BOSS_SPECS).find(
      ([, boss]) => boss.wave === table.wave,
    )?.[0] ?? null;
  if (table.bossId !== expected) {
    report(
      childPath(path, "bossId"),
      "contractMismatch",
      `wave ${table.wave} expects ${expected ?? "no boss"}`,
    );
  }
}

function inspectPools(
  table: WaveTableSpec,
  path: string,
  report: Report,
): void {
  const needsRoster = !table.morphologies.includes("boss");
  const needsAffixes = table.morphologies.includes("elite");
  if (needsRoster !== table.roster.length > 0) {
    report(
      childPath(path, "roster"),
      needsRoster ? "emptyPool" : "contractMismatch",
      needsRoster ? "must not be empty" : "boss waves have no roster",
    );
  }
  if (needsAffixes && table.affixPool.length === 0) {
    report(childPath(path, "affixPool"), "emptyPool", "must not be empty");
  }
}

export const waveTableRule = refine(
  object<WaveTableSpec>({
    wave: waveRule,
    morphologies: uniquePool(
      oneOf<WaveMorphology>([...DENSITY_MORPHOLOGIES, "boss"]),
    ),
    roster: uniqueList(enemyIdRule),
    affixPool: uniqueList(affixRule),
    bossId: nullable(bossRule),
  }),
  inspectMorphologies,
  inspectBossWave,
  inspectPools,
);

export const validateWaveTableSpec = toValidator(waveTableRule);
export const validateWaveTableSpecs = toListValidator(waveTableRule, "wave");
