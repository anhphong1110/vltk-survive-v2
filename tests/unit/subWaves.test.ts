import { describe, expect, test } from "vitest";
import {
  createRng,
  isBossWave,
  seedRngState,
  targetSeconds,
  type WaveMorphology,
} from "../../src/contracts/index.ts";
import { eliteAffixRange } from "../../src/contracts/powerCurve.ts";
import { waveBudget } from "../../src/rules/waveBudget.ts";
import { createGameContent, createSpawnPlan } from "../../src/sim/index.ts";
import {
  accrueSpawns,
  advanceSubWave,
  noteSubWaveKill,
  releasedCount,
  type SpawnPlan,
} from "../../src/sim/spawner.ts";
import { ALL_AFFIXES, strike } from "./affixes.harness.ts";
import { createArena, ofType, type Arena } from "./zone12.harness.ts";

const TICK = 1 / 60;
const content = createGameContent();
const hostiles = content.enemies.all();

function planFor(
  wave: number,
  morphology: WaveMorphology,
  seed = 1,
): SpawnPlan {
  const rng = createRng(seedRngState(seed, "combat"));
  return createSpawnPlan(waveBudget(wave, morphology), hostiles, rng);
}

function ticksToAdvance(plan: SpawnPlan): number {
  for (let tick = 1; tick <= 60 * 120; tick += 1) {
    if (advanceSubWave(plan, TICK)) return tick;
  }
  throw new Error("The next sub-wave never opened");
}

function killQuota(plan: SpawnPlan): number {
  return Math.ceil(plan.subWaves[plan.activeWaveIndex]!.count * 0.7);
}

describe("sub-wave plan", () => {
  test.each([
    ["standard", [15, 20, 25, 40], [0.85, 0.95, 1.05, 1.15], 0.22],
    ["swarm", [12, 16, 20, 24, 28], [0.85, 0.92, 1, 1.08, 1.15], 0.18],
    ["elite", [25, 35, 40], [0.9, 1, 1.1], 0.3],
  ] as const)("splits a %s stage", (morphology, shares, tiers, safety) => {
    const { subWaves, kinds } = planFor(8, morphology);
    expect(subWaves.map((slice) => slice.hpTierMult)).toEqual(tiers);
    let next = 0;
    subWaves.forEach((slice, index) => {
      expect(slice.startIndex).toBe(next);
      next += slice.count;
      const exact = (kinds.length * shares[index]!) / 100;
      expect(Math.abs(slice.count - exact)).toBeLessThan(1);
      expect(slice.burstCount).toBe(Math.ceil((slice.count * 35) / 100));
      expect(slice.safetySeconds).toBe(Math.round(safety * targetSeconds(8)));
    });
    expect(next).toBe(kinds.length);
  });

  test("keeps a boss stage as one sub-wave", () => {
    const spec = waveBudget(10, "boss");
    const plan = createSpawnPlan(
      spec,
      content.bosses.all(),
      createRng(seedRngState(1, "combat")),
    );
    expect(plan.subWaves).toHaveLength(1);
    expect(plan.subWaves[0]!.hpTierMult).toBe(1);
    expect(releasedCount(plan)).toBe(spec.enemyCount);
  });

  test("conserves the stage HP budget on every stage", () => {
    for (let wave = 1; wave <= 30; wave += 1) {
      if (isBossWave(wave)) continue;
      for (const morphology of ["standard", "swarm", "elite"] as const) {
        const total = planFor(wave, morphology).hp.reduce((a, b) => a + b, 0);
        const { totalHp } = waveBudget(wave, morphology);
        expect(total).toBe(totalHp);
      }
    }
  });

  test("leans standard stages towards heavy or ranged enemies late", () => {
    const heavy = [0, 0];
    const all = [0, 0];
    for (let sample = 0; sample < 25 * 30; sample += 1) {
      const wave = (sample % 30) + 1;
      if (isBossWave(wave)) continue;
      const { kinds, subWaves } = planFor(wave, "standard", sample);
      subWaves.forEach(({ startIndex, count }, index) => {
        const half = index < 2 ? 0 : 1;
        for (const kind of kinds.subarray(startIndex, startIndex + count)) {
          const hostile = hostiles[kind]!;
          if (!("archetype" in hostile)) continue;
          all[half]! += 1;
          if (hostile.hpWeight > 1 || hostile.archetype === "ranged") {
            heavy[half]! += 1;
          }
        }
      });
    }

    expect(heavy[1]! / all[1]!).toBeGreaterThan(heavy[0]! / all[0]! + 0.02);
  });

  test("caps elite affixes only in the opening sub-wave", () => {
    const { max } = eliteAffixRange(27);
    expect(max).toBeGreaterThan(1);
    expect(
      planFor(27, "elite").subWaves.map((slice) => slice.maxAffixes),
    ).toEqual([1, max, max]);
  });
});

describe("sub-wave triggers", () => {
  test("opens the next sub-wave 1s after 70% of this one dies", () => {
    const plan = planFor(8, "standard");
    plan.spawned = releasedCount(plan);
    const quota = killQuota(plan);
    for (let kill = 1; kill < quota; kill += 1) noteSubWaveKill(plan, 1);
    for (let tick = 0; tick < 120; tick += 1) {
      expect(advanceSubWave(plan, TICK)).toBe(false);
    }
    noteSubWaveKill(plan, 1);
    expect(ticksToAdvance(plan)).toBe(60);
    expect(plan.activeWaveIndex).toBe(1);
    expect(plan.activeWaveKilled).toBe(0);
  });

  test("ignores kills that belong to an earlier sub-wave", () => {
    const plan = planFor(8, "standard");
    plan.activeWaveIndex = 1;
    noteSubWaveKill(plan, 1);
    noteSubWaveKill(plan, 0);
    expect(plan.activeWaveKilled).toBe(0);
    noteSubWaveKill(plan, 2);
    expect(plan.activeWaveKilled).toBe(1);
  });

  test("falls back to the hidden safety limit when nothing dies", () => {
    const plan = planFor(8, "standard");
    const { safetySeconds } = plan.subWaves[0]!;
    const ticks = ticksToAdvance(plan);
    expect(Math.abs(ticks - (safetySeconds + 1) * 60)).toBeLessThanOrEqual(1);
    expect(plan.activeWaveIndex).toBe(1);
  });

  test("stops advancing on the last sub-wave", () => {
    const plan = planFor(8, "elite");
    plan.activeWaveIndex = 2;
    for (let tick = 0; tick < 60 * 120; tick += 1) {
      expect(advanceSubWave(plan, TICK)).toBe(false);
    }
  });

  test("bursts the first 35% over 2.5s, then paces adaptively", () => {
    const plan = planFor(8, "standard");
    const { burstCount } = plan.subWaves[0]!;
    plan.accumulator = 0;
    accrueSpawns(plan, 0, 2.5);
    expect(plan.accumulator).toBeCloseTo(burstCount);
    plan.spawned = burstCount;
    plan.accumulator = 0;
    accrueSpawns(plan, 0, 2.5);
    expect(plan.accumulator).toBeGreaterThan(0);
    expect(plan.accumulator).toBeLessThan(burstCount);
    plan.spawned = 0;
    plan.accumulator = 0;
    accrueSpawns(plan, plan.targetAlive, 2.5);
    expect(plan.accumulator).toBe(0);
  });
});

function stageArena(wave: number, morphology: "standard" | "elite"): Arena {
  const affixPool = morphology === "elite" ? ALL_AFFIXES : undefined;
  const arena = createArena({ wave, morphology, affixPool });
  arena.rt.spawnPlan.spawned = 0;
  return arena;
}

function spawnSubWave(arena: Arena) {
  const { spawnPlan } = arena.rt;
  return arena.runUntil(
    () => spawnPlan.spawned >= releasedCount(spawnPlan),
    60 * 60,
  );
}

function aliveOfSubWave(arena: Arena, subWave: number): number[] {
  const { buffer, subWaveTag } = arena.rt.enemies;
  return Array.from({ length: buffer.count }, (_, slot) => slot)
    .filter((slot) => subWaveTag[slot] === subWave)
    .map((slot) => buffer.uid[slot]!);
}

function affixCounts(arena: Arena, subWave: number): number[] {
  return aliveOfSubWave(arena, subWave).map((uid) => {
    const mask = arena.rt.enemies.buffer.affixMask[arena.slotOf(uid)]!;
    return mask.toString(2).replaceAll("0", "").length;
  });
}

describe("sub-waves in the running sim", () => {
  test("counts kills per sub-wave and announces the next one", () => {
    const arena = stageArena(8, "standard");
    const { sim, rt } = arena;
    const total = rt.spawnPlan.kinds.length;
    const early = spawnSubWave(arena);
    expect(ofType(early, "subWaveStarted")).toEqual([]);
    const opening = aliveOfSubWave(arena, 1);
    const quota = killQuota(rt.spawnPlan);
    const selfKilled = rt.spawnPlan.activeWaveKilled;
    const struck = opening.slice(0, quota - selfKilled);
    for (const uid of struck) strike(arena, uid, 1e12);
    expect(rt.spawnPlan.activeWaveKilled).toBe(quota);

    const waiting = arena.run(59);
    expect(ofType(waiting, "subWaveStarted")).toEqual([]);
    const opened = arena.run(2);
    const [started] = ofType(opened, "subWaveStarted");
    const selfDestructed =
      ofType(waiting, "enemyKilled").length +
      ofType(opened, "enemyKilled").length;

    expect(started).toMatchObject({ subWaveIndex: 1, subWaveCount: 4 });
    expect(Number.isFinite(started!.spawnAngleRadians)).toBe(true);
    expect(sim.snapshot.subWaveIndex).toBe(1);
    expect(sim.snapshot.subWaveCount).toBe(4);
    expect(sim.snapshot.enemiesRemaining).toBe(total - quota - selfDestructed);
  });

  test("gives the opening elite sub-wave at most one affix", () => {
    const arena = stageArena(27, "elite");
    spawnSubWave(arena);
    expect(Math.max(...affixCounts(arena, 1))).toBe(1);
    arena.rt.snapshot.enemies.count = 0;
    arena.runUntil(() => arena.rt.spawnPlan.activeWaveIndex === 1, 60 * 60);
    spawnSubWave(arena);
    expect(Math.max(...affixCounts(arena, 2))).toBeGreaterThan(1);
  });
});
