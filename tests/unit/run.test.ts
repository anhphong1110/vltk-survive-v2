import { describe, expect, test } from "vitest";
import {
  isBossWave,
  totalXpAtLevel,
  type HeroState,
} from "../../src/contracts/index.ts";
import {
  createHuyenLoiContent,
  createSimulatedGear,
  cumulativeFloor,
  grantProgressionFloor,
  intermissionHp,
  probeSingleTargetDps,
  Run,
  startingHero,
} from "../../src/sim/index.ts";
import { createAutopilot } from "../balance/autopilot.ts";
import { playWave } from "../balance/waveRun.ts";

function createRun(seed: number): Run {
  const content = createHuyenLoiContent();
  const loadout = createSimulatedGear(content);
  return new Run({ seed, content, loadout });
}

describe("intermission", () => {
  test("heals 35% after a normal wave and fully after a boss wave", () => {
    expect(intermissionHp(4, 100, 400)).toBe(240);
    expect(intermissionHp(4, 390, 400)).toBe(400);
    expect(intermissionHp(5, 1, 400)).toBe(400);
  });

  test("tops an under-performing run up to the progression floor", () => {
    const floor = cumulativeFloor(3);
    const starved = grantProgressionFloor(3, { level: 1, xp: 0 }, 0);
    const { level, xp } = starved.progress;
    expect(totalXpAtLevel(level) + xp).toBe(floor.xp);
    expect(starved.gold).toBe(floor.gold);
  });

  test("grants nothing to a run that is already ahead of the floor", () => {
    const ahead = { level: 20, xp: 5 };
    expect(grantProgressionFloor(3, ahead, 10_000)).toEqual({
      progress: ahead,
      gold: 0,
    });
  });
});

describe("simulated gear", () => {
  test("keeps the damage gained from levelling up on the same wave", () => {
    const content = createHuyenLoiContent();
    const loadout = createSimulatedGear(content)(6);
    const fresh = startingHero("huyenLoi");
    const [skill] = fresh.activeSkills;
    const upgraded: HeroState = {
      ...fresh,
      activeSkills: [{ ...skill!, level: 3 }],
    };
    const dps = (hero: HeroState) =>
      probeSingleTargetDps(content, hero, loadout, 1);

    expect(dps(upgraded)).toBeGreaterThan(dps(fresh));
  });
});

describe("Huyen Loi run", () => {
  test("plays all thirty stages with six bosses through to victory", () => {
    const run = createRun(1);
    const autopilot = createAutopilot("p50", 1);
    for (let wave = 1; wave <= 30; wave += 1) {
      expect(run.wave).toBe(wave);
      expect(playWave(run, autopilot).status).toBe("cleared");
      if (wave === 30) break;

      expect(run.phase).toBe("shop");
      const { hp, maxHp } = run.sim.snapshot.hero;
      const healed = isBossWave(wave) ? 1 : 0.35;
      expect(run.hero.hp).toBeCloseTo(Math.min(maxHp, hp + maxHp * healed));
      run.startNextWave();
    }

    expect(run.phase).toBe("victory");
    expect(run.hero.level).toBeGreaterThan(20);
    expect(run.goldEarned).toBeGreaterThanOrEqual(cumulativeFloor(30).gold);
    expect(run.waveResults.map((result) => result.morphology)).toEqual(
      Array.from({ length: 30 }, (_, i) => {
        if (i === 0) return "swarm";
        return isBossWave(i + 1) ? "boss" : "standard";
      }),
    );
  }, 60_000);

  test("rejects a next wave and a level-up choice outside their phases", () => {
    const run = createRun(1);
    expect(() => run.startNextWave()).toThrow("combat");
    expect(() => run.chooseLevelUp(0)).toThrow(RangeError);
  });
});
