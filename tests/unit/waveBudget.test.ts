import { describe, expect, test } from "vitest";
import {
  BOSS_WAVES,
  dmgScale,
  MAX_ACTIVE_ENEMIES,
  MORPHOLOGY_SPECS,
  type WaveMorphology,
} from "../../src/contracts/index.ts";
import {
  spawnRateMultiplier,
  spawnRatePerSecond,
  waveBudget,
  waveMorphologies,
  type SpawnPacing,
} from "../../src/rules/waveBudget.ts";

const WAVES = Array.from({ length: 30 }, (_, index) => index + 1);
const TARGET_MULT: Record<WaveMorphology, number> = {
  swarm: 5.2,
  standard: 3.7,
  elite: 1.9,
  boss: 1.15,
};
const ANCHOR_DPS = [
  [1, 18],
  [5, 42],
  [10, 115],
  [15, 260],
  [20, 490],
  [25, 820],
  [30, 1250],
] as const;

function expectedDps(wave: number): number {
  const upper = ANCHOR_DPS.findIndex(([anchor]) => anchor >= wave);
  const [highWave, high] = ANCHOR_DPS[upper]!;
  if (highWave === wave) return high;
  const [lowWave, low] = ANCHOR_DPS[upper - 1]!;
  return low * (high / low) ** ((wave - lowWave) / (highWave - lowWave));
}

function pacingOf(wave: number, morphology: WaveMorphology): SpawnPacing {
  const { pacing } = waveBudget(wave, morphology);
  if (pacing === null) throw new Error("Expected a paced wave");
  return pacing;
}

describe("wave budget", () => {
  test.each(WAVES)("wave %i follows the WaveHP formula", (wave) => {
    const boss = wave % 5 === 0;
    const target = boss
      ? 88 + (37 * (wave - 5)) / 25
      : 76 + (32 * (wave - 1)) / 28;
    const overhead = boss ? 10 : 16;
    for (const morphology of waveMorphologies(wave)) {
      const budget = waveBudget(wave, morphology);
      expect(budget.targetSeconds).toBeCloseTo(target, 10);
      expect(budget.overheadSeconds).toBe(overhead);
      expect(budget.totalHp).toBe(
        Math.round(
          expectedDps(wave) * TARGET_MULT[morphology] * (target - overhead),
        ),
      );
      expect(budget.enemyHp * budget.enemyCount).toBeCloseTo(budget.totalHp, 8);
      expect(budget.dmgScale).toBe(dmgScale(wave));
    }
  });

  test("boss waves only offer the boss morphology", () => {
    for (const wave of WAVES) {
      expect(waveMorphologies(wave)).toEqual(
        (BOSS_WAVES as readonly number[]).includes(wave)
          ? ["boss"]
          : ["swarm", "standard", "elite"],
      );
    }
    expect(() => waveBudget(5, "swarm")).toThrow(RangeError);
    expect(() => waveBudget(6, "boss")).toThrow(RangeError);
    expect(() => waveBudget(31, "swarm")).toThrow(RangeError);
  });

  test.each(["swarm", "standard", "elite"] as const)(
    "%s enemy counts grow across the run within their range",
    (morphology) => {
      const spec = MORPHOLOGY_SPECS[morphology];
      const counts = WAVES.filter((wave) => wave % 5 !== 0).map(
        (wave) => waveBudget(wave, morphology).enemyCount,
      );
      expect(counts[0]).toBe(spec.minEnemies);
      for (let index = 1; index < counts.length; index += 1) {
        expect(counts[index]).toBeGreaterThanOrEqual(counts[index - 1]!);
        expect(counts[index]).toBeLessThanOrEqual(spec.maxEnemies);
      }
      expect(waveBudget(29, morphology).targetAlive).toBe(spec.targetAlive);
    },
  );

  test("wave 15 splits boss HP between two bodies", () => {
    const twins = waveBudget(15, "boss");
    expect(twins.enemyCount).toBe(2);
    expect(twins.enemyHp).toBe(twins.totalHp / 2);
    expect(waveBudget(30, "boss").enemyCount).toBe(1);
    expect(twins.pacing).toBeNull();
  });

  test("enemy damage applies zone, wave scale and morphology", () => {
    expect(waveBudget(1, "swarm").enemyDamage).toBe(9);
    expect(waveBudget(1, "standard").enemyDamage).toBe(12);
    expect(waveBudget(1, "elite").enemyDamage).toBeCloseTo(16.2, 10);
    expect(waveBudget(30, "boss").enemyDamage).toBeCloseTo(110.88, 10);
  });
});

describe("adaptive spawn pacing", () => {
  const pacing = pacingOf(1, "standard");

  test("the schedule spawns the wave within 83% of the target time", () => {
    expect(pacing.scheduleSeconds).toBeCloseTo(0.83 * 76, 10);
    expect(pacing.baseRatePerSecond * pacing.scheduleSeconds).toBeCloseTo(
      80,
      10,
    );
  });

  test("the rate rises up to 1.6x below 35% of target alive", () => {
    expect(pacing.lowAliveThreshold).toBeCloseTo(12.6, 10);
    expect(spawnRateMultiplier(pacing, 36)).toBe(1);
    expect(spawnRateMultiplier(pacing, 13)).toBe(1);
    expect(spawnRateMultiplier(pacing, 6.3)).toBeCloseTo(1.3, 10);
    expect(spawnRateMultiplier(pacing, 0)).toBeCloseTo(1.6, 10);
  });

  test("spawning stops at the enemy cap", () => {
    expect(spawnRatePerSecond(pacing, 40)).toBe(pacing.baseRatePerSecond);
    expect(spawnRatePerSecond(pacing, MAX_ACTIVE_ENEMIES)).toBe(0);
  });
});
