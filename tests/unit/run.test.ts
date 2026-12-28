import { describe, expect, test } from "vitest";
import {
  isBossWave,
  ROUTE_FORKS,
  totalXpAtLevel,
  type HeroState,
} from "../../src/contracts/index.ts";
import { routeSpecAfter } from "../../src/data/routes.ts";
import {
  createGameContent,
  createSimulatedGear,
  cumulativeFloor,
  grantProgressionFloor,
  intermissionHp,
  probeSingleTargetDps,
  Run,
  startingHero,
} from "../../src/sim/index.ts";
import { createAutopilot } from "../balance/autopilot.ts";
import { spendSkillPoints } from "../balance/spendPoints.ts";
import { playWave } from "../balance/waveRun.ts";

function createRun(seed: number): Run {
  const content = createGameContent();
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
    const content = createGameContent();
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

      const forked = ROUTE_FORKS.some((fork) => fork.afterWave === wave);
      expect(run.phase).toBe(forked ? "pathMap" : "shop");
      const { hp, maxHp } = run.sim.snapshot.hero;
      const healed = isBossWave(wave) ? 1 : 0.35;
      expect(run.hero.hp).toBeCloseTo(Math.min(maxHp, hp + maxHp * healed));
      run.autoResolveJourney();
      expect(run.phase).toBe("shop");
      spendSkillPoints(run);
      run.startNextWave();
    }

    expect(run.phase).toBe("victory");
    expect(run.hero.level).toBeGreaterThan(20);
    expect(run.goldEarned).toBeGreaterThanOrEqual(cumulativeFloor(30).gold);
    expect(run.waveResults.map((result) => result.morphology)).toEqual(
      Array.from({ length: 30 }, (_, i) => {
        if (i === 0) return "swarm";
        if (isBossWave(i + 1)) return "boss";
        const fork = ROUTE_FORKS.find(
          ({ firstWave, lastWave }) => i + 1 >= firstWave && i + 1 <= lastWave,
        );
        return fork
          ? routeSpecAfter(fork.afterWave)!.branches[0]!.morphology
          : "standard";
      }),
    );
  }, 60_000);

  test("rejects a next wave and a skill point outside their phases", () => {
    const run = createRun(1);
    expect(() => run.startNextWave()).toThrow("combat");
    expect(run.investSkill("lienLoi")).toMatchObject({
      ok: false,
      reason: "wrongPhase",
    });
  });
});
