import { BOSS_SPECS } from "../contracts/enemies.ts";
import type { Rng } from "../contracts/rng.ts";
import type { WaveSpec } from "../contracts/sim.ts";
import { MORPHOLOGY_SPECS, type WaveMorphology } from "../contracts/waves.ts";
import {
  spawnPacing,
  spawnRatePerSecond,
  type SpawnPacing,
} from "../rules/waveBudget.ts";
import type { HostileDefinition } from "./definitions.ts";

const XP_ROUNDING_EPSILON = 1e-9;

export interface SpawnPlan {
  readonly kinds: Uint16Array;
  readonly hp: Float64Array;
  readonly pacing: SpawnPacing | null;
  readonly targetAlive: number;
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
): number {
  let total = 0;
  for (const kind of roster) total += spawnWeightOf(hostiles[kind]!);
  let roll = rng.nextFloat() * total;
  for (const kind of roster) {
    roll -= spawnWeightOf(hostiles[kind]!);
    if (roll < 0) return kind;
  }
  return roster[roster.length - 1]!;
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
  const kinds = new Uint16Array(spec.enemyCount);
  const hp = new Float64Array(spec.enemyCount);
  let totalWeight = 0;
  for (let index = 0; index < spec.enemyCount; index += 1) {
    kinds[index] = pickKind(roster, hostiles, rng);
    totalWeight += hpWeightOf(hostiles[kinds[index]!]!);
  }
  for (let index = 0; index < spec.enemyCount; index += 1) {
    const weight = hpWeightOf(hostiles[kinds[index]!]!);
    hp[index] = (spec.totalHp * weight) / totalWeight;
  }
  const pacing =
    spec.morphology === "boss" ? null : spawnPacing(spec.wave, spec);
  const { targetAlive } = spec;
  return { kinds, hp, pacing, targetAlive, spawned: 0, accumulator: 1 };
}

export function accrueSpawns(plan: SpawnPlan, alive: number, dt: number): void {
  if (plan.pacing === null || alive >= plan.targetAlive) return;
  plan.accumulator += spawnRatePerSecond(plan.pacing, alive) * dt;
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
