import { BOSS_SPECS } from "../contracts/enemies.ts";
import type { Rng } from "../contracts/rng.ts";
import type { WaveSpec } from "../contracts/sim.ts";
import {
  MORPHOLOGY_SPECS,
  SUB_WAVE_RULES,
  type SubWaveSlice,
  type WaveMorphology,
} from "../contracts/waves.ts";
import {
  spawnPacing,
  spawnRatePerSecond,
  subWaveSlices,
  type SpawnPacing,
} from "../rules/waveBudget.ts";
import type { HostileDefinition } from "./definitions.ts";

const XP_ROUNDING_EPSILON = 1e-9;
const TIME_EPSILON = 1e-9;
const LATE_SUB_WAVE_INDEX = 2;
const EARLY_LIGHT_FAVOR = 1.25;
const LATE_HEAVY_FAVOR = 1.3;

export interface SpawnPlan {
  readonly kinds: Uint16Array;
  readonly hp: Float64Array;
  readonly pacing: SpawnPacing | null;
  readonly targetAlive: number;
  readonly subWaves: readonly SubWaveSlice[];
  activeWaveIndex: number;
  activeWaveElapsed: number;
  activeWaveKilled: number;
  nextWaveDelay: number;
  burstAngle: number | null;
  spawned: number;
  accumulator: number;
}

export interface XpLedger {
  readonly weight: number;
  remainder: number;
}

function spawnWeightOf(definition: HostileDefinition): number {
  return "spawnWeight" in definition ? definition.spawnWeight : 1;
}

function hpWeightOf(definition: HostileDefinition): number {
  return "hpWeight" in definition ? definition.hpWeight : 1;
}

function isEligible(definition: HostileDefinition, spec: WaveSpec): boolean {
  if (spec.morphology === "boss") {
    return (
      "phaseThresholds" in definition &&
      BOSS_SPECS[definition.id].wave === spec.wave
    );
  }
  if (!("spawnWeight" in definition)) return false;
  if (spec.roster !== undefined) return spec.roster.includes(definition.id);
  return definition.firstWave <= spec.wave && definition.lastWave >= spec.wave;
}

function pickKind(
  roster: readonly number[],
  hostiles: readonly HostileDefinition[],
  rng: Rng,
  favorsHeavy: boolean | null,
): number {
  let total = 0;
  for (const kind of roster) {
    total += phaseWeightOf(hostiles[kind]!, favorsHeavy);
  }
  let roll = rng.nextFloat() * total;
  for (const kind of roster) {
    roll -= phaseWeightOf(hostiles[kind]!, favorsHeavy);
    if (roll < 0) return kind;
  }
  return roster[roster.length - 1]!;
}

function isHeavyOrRanged(definition: HostileDefinition): boolean {
  if (hpWeightOf(definition) > 1) return true;
  return "archetype" in definition && definition.archetype === "ranged";
}

function phaseWeightOf(
  definition: HostileDefinition,
  favorsHeavy: boolean | null,
): number {
  const weight = spawnWeightOf(definition);
  if (isHeavyOrRanged(definition) !== favorsHeavy) return weight;
  return weight * (favorsHeavy ? LATE_HEAVY_FAVOR : EARLY_LIGHT_FAVOR);
}

function pickKinds(
  spec: WaveSpec,
  subWaves: readonly SubWaveSlice[],
  roster: readonly number[],
  hostiles: readonly HostileDefinition[],
  rng: Rng,
): Uint16Array {
  const kinds = new Uint16Array(spec.enemyCount);
  subWaves.forEach(({ startIndex, count }, subWave) => {
    const favorsHeavy =
      spec.morphology === "standard" ? subWave >= LATE_SUB_WAVE_INDEX : null;
    for (let index = startIndex; index < startIndex + count; index += 1) {
      kinds[index] = pickKind(roster, hostiles, rng, favorsHeavy);
    }
  });
  return kinds;
}

function shareHp(
  totalHp: number,
  kinds: Uint16Array,
  subWaves: readonly SubWaveSlice[],
  hostiles: readonly HostileDefinition[],
): Float64Array {
  const hp = new Float64Array(kinds.length);
  let totalWeight = 0;
  for (const { startIndex, count, hpTierMult } of subWaves) {
    for (let index = startIndex; index < startIndex + count; index += 1) {
      hp[index] = hpWeightOf(hostiles[kinds[index]!]!) * hpTierMult;
      totalWeight += hp[index]!;
    }
  }
  const last = kinds.length - 1;
  let shared = 0;
  for (let index = 0; index < last; index += 1) {
    hp[index] = (totalHp * hp[index]!) / totalWeight;
    shared += hp[index]!;
  }
  hp[last] = totalHp - shared;
  return hp;
}

export function createSpawnPlan(
  spec: WaveSpec,
  hostiles: readonly HostileDefinition[],
  rng: Rng,
): SpawnPlan {
  const roster = hostiles.flatMap((definition, index) =>
    isEligible(definition, spec) ? [index] : [],
  );
  if (roster.length === 0) {
    throw new Error(`No hostile is registered for wave ${spec.wave}`);
  }
  const subWaves = subWaveSlices(spec.wave, spec.morphology, spec.enemyCount);
  const kinds = pickKinds(spec, subWaves, roster, hostiles, rng);
  const hp = shareHp(spec.totalHp, kinds, subWaves, hostiles);
  const pacing =
    spec.morphology === "boss" ? null : spawnPacing(spec.wave, spec);
  return {
    kinds,
    hp,
    pacing,
    targetAlive: spec.targetAlive,
    subWaves,
    activeWaveIndex: 0,
    activeWaveElapsed: 0,
    activeWaveKilled: 0,
    nextWaveDelay: SUB_WAVE_RULES.delaySeconds,
    burstAngle: null,
    spawned: 0,
    accumulator: 1,
  };
}

export function subWaveIndexOf(plan: SpawnPlan, spawnIndex: number): number {
  let index = plan.subWaves.length - 1;
  while (index > 0 && spawnIndex < plan.subWaves[index]!.startIndex) {
    index -= 1;
  }
  return index;
}

export function releasedCount(plan: SpawnPlan): number {
  const { startIndex, count } = plan.subWaves[plan.activeWaveIndex]!;
  return startIndex + count;
}

export function isBursting(plan: SpawnPlan): boolean {
  const { startIndex, burstCount } = plan.subWaves[plan.activeWaveIndex]!;
  return plan.spawned < startIndex + burstCount;
}

export function accrueSpawns(plan: SpawnPlan, alive: number, dt: number): void {
  if (plan.pacing === null || alive >= plan.targetAlive) return;
  const rate = isBursting(plan)
    ? plan.subWaves[plan.activeWaveIndex]!.burstCount /
      SUB_WAVE_RULES.burstSeconds
    : spawnRatePerSecond(plan.pacing, alive);
  plan.accumulator += rate * dt;
}

export function noteSubWaveKill(plan: SpawnPlan, subWaveTag: number): void {
  if (subWaveTag === plan.activeWaveIndex + 1) plan.activeWaveKilled += 1;
}

export function advanceSubWave(plan: SpawnPlan, dt: number): boolean {
  if (plan.activeWaveIndex + 1 >= plan.subWaves.length) return false;
  if (plan.spawned >= plan.kinds.length) return false;
  const { count, safetySeconds } = plan.subWaves[plan.activeWaveIndex]!;
  const quota = Math.ceil((count * SUB_WAVE_RULES.clearPercent) / 100);
  plan.activeWaveElapsed += dt;
  const cleared = plan.activeWaveKilled >= quota;
  const stalled = plan.activeWaveElapsed >= safetySeconds - TIME_EPSILON;
  if (!cleared && !stalled) return false;
  plan.nextWaveDelay -= dt;
  if (plan.nextWaveDelay > TIME_EPSILON) return false;
  plan.activeWaveIndex += 1;
  plan.activeWaveElapsed = 0;
  plan.activeWaveKilled = 0;
  plan.nextWaveDelay = SUB_WAVE_RULES.delaySeconds;
  return true;
}

export function createXpLedger(morphology: WaveMorphology): XpLedger {
  const weight =
    morphology === "boss" ? 1 : MORPHOLOGY_SPECS[morphology].hpWeight;
  return { weight, remainder: 0 };
}

export function takeXp(ledger: XpLedger, xpReward: number): number {
  const owed = ledger.remainder + xpReward * ledger.weight;
  const granted = Math.floor(owed + XP_ROUNDING_EPSILON);
  ledger.remainder = owed - granted;
  return granted;
}
