import { describe, expect, test } from "vitest";
import {
  createRng,
  seedRngState,
  targetSeconds,
  waveHp,
} from "../../src/contracts/index.ts";
import { WAVE_TABLES_01_10 } from "../../src/data/index.ts";
import { waveBudget } from "../../src/rules/waveBudget.ts";
import {
  createGameContent,
  createSpawnPlan,
  createXpLedger,
  takeXp,
} from "../../src/sim/index.ts";
import { accrueSpawns, type SpawnPlan } from "../../src/sim/spawner.ts";

const WAVE = 4;
const content = createGameContent();
const hostiles = content.enemies.all();
const spec = {
  ...waveBudget(WAVE, "standard"),
  roster: WAVE_TABLES_01_10[WAVE - 1]!.roster,
};

function plan(): SpawnPlan {
  const rng = createRng(seedRngState(1, "combat"));
  return createSpawnPlan(spec, hostiles, rng);
}

function accrued(alive: number, seconds: number): number {
  const target = plan();
  target.spawned = target.subWaves[0]!.burstCount;
  const before = target.accumulator;
  accrueSpawns(target, alive, seconds);
  return target.accumulator - before;
}

describe("adaptive spawner", () => {
  const calm = Math.ceil(spec.targetAlive * 0.35);
  const scheduleSeconds = 0.83 * targetSeconds(WAVE);

  test("paces the post-burst spawns over 0.83 of the target time", () => {
    expect(accrued(calm, scheduleSeconds)).toBeCloseTo(spec.enemyCount);
  });

  test("accelerates up to 1.6x below 35% of the alive target", () => {
    const base = accrued(calm, 1);
    expect(accrued(0, 1)).toBeCloseTo(base * 1.6);
    const half = (spec.targetAlive * 0.35) / 2;
    expect(accrued(half, 1)).toBeCloseTo(base * 1.3);
  });

  test("holds spawns once the alive target is reached", () => {
    expect(accrued(spec.targetAlive, 1)).toBe(0);
  });

  test("splits the wave HP budget by enemy HP weight and sub-wave tier", () => {
    const { kinds, hp, subWaves } = plan();
    const total = hp.reduce((sum, value) => sum + value, 0);
    expect(total).toBeCloseTo(waveHp(WAVE, "standard"), 6);
    const hpPerWeight = subWaves.flatMap(({ startIndex, count, hpTierMult }) =>
      Array.from(hp.subarray(startIndex, startIndex + count), (value, at) => {
        const definition = hostiles[kinds[startIndex + at]!]!;
        const weight = "hpWeight" in definition ? definition.hpWeight : 1;
        return value / (weight * hpTierMult);
      }),
    );
    expect(new Set(kinds).size).toBeGreaterThan(1);
    for (const value of hpPerWeight) {
      expect(value).toBeCloseTo(hpPerWeight[0]!, 6);
    }
  });

  test.each([
    ["swarm", 2, [1, 1, 1, 1, 1, 1, 1, 1, 1, 2]],
    ["elite", 3, [13, 14, 13, 14]],
  ] as const)("carries the %s XP fraction over", (morphology, xp, grants) => {
    const ledger = createXpLedger(morphology);
    expect(grants.map(() => takeXp(ledger, xp))).toEqual(grants);
  });
});
