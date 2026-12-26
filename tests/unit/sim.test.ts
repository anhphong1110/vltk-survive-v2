import { describe, expect, test } from "vitest";
import {
  ARENA_BOUNDS,
  createRng,
  MAX_ACTIVE_ENEMIES,
  seedRngState,
  type SimEvent,
  type SimInput,
  type SimSetup,
} from "../../src/contracts/index.ts";
import {
  createFixtureContent,
  createFixtureSetup,
  createIdleInput,
  createSim,
  fixtureAutopilot,
  FIXTURE_HERO,
  FIXTURE_STATS,
  runFixtureSmoke,
  SpatialGrid,
  type WorldSim,
} from "../../src/sim/index.ts";

function setupFor(seed: number): SimSetup {
  return createFixtureSetup(1, seedRngState(seed, "combat"));
}

function scriptedInput(input: SimInput, tick: number): SimInput {
  fixtureAutopilot(input, tick);
  input.dash = tick % 150 === 0;
  input.autoAim = tick % 400 < 300;
  input.aimX = 1;
  input.aimZ = -0.5;
  return input;
}

function runScripted(sim: WorldSim, ticks: number, from = 0): SimEvent[] {
  const input = createIdleInput();
  const events: SimEvent[] = [];
  for (let tick = from; tick < from + ticks; tick += 1) {
    sim.step(scriptedInput(input, tick));
    sim.drainEvents((event) => events.push({ ...event }));
  }
  return events;
}

function toughSetup(enemyCount: number): SimSetup {
  const base = setupFor(7);
  return {
    ...base,
    wave: { ...base.wave, enemyCount, targetAlive: 80, totalHp: 1e9 },
    hero: { ...base.hero, hp: 1e9 },
    stats: { ...base.stats, maxHp: 1e9 },
  };
}

describe("sim determinism", () => {
  test("the same seed and inputs give identical snapshots and events", () => {
    const first = createSim(setupFor(11), createFixtureContent());
    const second = createSim(setupFor(11), createFixtureContent());
    const firstEvents = runScripted(first, 1500);
    const secondEvents = runScripted(second, 1500);
    expect(second.snapshot).toStrictEqual(first.snapshot);
    expect(secondEvents).toStrictEqual(firstEvents);
    expect(second.combatRng()).toStrictEqual(first.combatRng());
  });

  test("a different seed diverges", () => {
    const first = createSim(setupFor(11), createFixtureContent());
    const second = createSim(setupFor(12), createFixtureContent());
    runScripted(first, 300);
    runScripted(second, 300);
    expect(second.snapshot.enemies.x).not.toStrictEqual(
      first.snapshot.enemies.x,
    );
  });

  test("frame slicing does not change the fixed-step result", () => {
    const whole = createSim(setupFor(3), createFixtureContent());
    const halves = createSim(setupFor(3), createFixtureContent());
    const input = fixtureAutopilot(createIdleInput(), 0);
    for (let frame = 0; frame < 600; frame += 1) whole.step(input);
    for (let frame = 0; frame < 1200; frame += 1) halves.step(input, 1 / 120);
    expect(halves.snapshot).toStrictEqual(whole.snapshot);
  });
});

describe("updateHero", () => {
  test("applies a new build mid-wave without restarting the wave", () => {
    const base = setupFor(5);
    const sim = createSim(
      { ...base, wave: { ...base.wave, totalHp: 1e8 } },
      createFixtureContent(),
    );
    const isChainHit = (event: SimEvent) =>
      event.type === "enemyDamaged" && event.skillId === "lienLoi"
        ? [event.amount]
        : [];
    const before = runScripted(sim, 600).flatMap(isChainHit);
    const { hero, enemies } = sim.snapshot;
    const previous = {
      hp: hero.hp,
      tick: sim.snapshot.tick,
      enemies: enemies.count,
      cooldown: hero.skillCooldownSeconds[0],
    };

    sim.updateHero(
      {
        ...FIXTURE_HERO,
        level: 9,
        activeSkills: [{ skillId: "lienLoi", level: 6, variantId: null }],
      },
      {
        ...FIXTURE_STATS,
        maxHp: FIXTURE_STATS.maxHp + 100,
        damageMultiplier: 10,
      },
    );

    expect(hero.level).toBe(9);
    expect(hero.maxHp).toBe(FIXTURE_STATS.maxHp + 100);
    expect(hero.hp).toBeCloseTo(previous.hp + 100);
    expect(hero.skillCooldownSeconds[0]).toBe(previous.cooldown);
    expect(hero.skillPhaseIndex[1]).toBe(-1);
    expect(sim.snapshot.tick).toBe(previous.tick);
    expect(enemies.count).toBe(previous.enemies);

    const after = runScripted(sim, 600, 600).flatMap(isChainHit);
    expect(Math.max(...after)).toBeGreaterThan(Math.max(...before) * 3);
    expect(sim.status).toBe("running");
  });
});

describe("SpatialGrid", () => {
  test("circle queries match a brute force search", () => {
    const rng = createRng(seedRngState(99, "combat"));
    const spread = () => (rng.nextFloat() - 0.5) * 2.4 * ARENA_BOUNDS.maxX;
    const grid = new SpatialGrid(MAX_ACTIVE_ENEMIES);
    for (let round = 0; round < 20; round += 1) {
      grid.clear();
      const items = Array.from({ length: MAX_ACTIVE_ENEMIES }, (_, item) => {
        const entry = {
          item,
          x: spread(),
          z: spread(),
          radius: rng.nextFloat() * 60,
        };
        grid.insert(item, entry.x, entry.z, entry.radius);
        return entry;
      });
      for (let query = 0; query < 30; query += 1) {
        const anchor = items[rng.nextInt(0, items.length)]!;
        const x = anchor.x + rng.nextFloat() * 200 - 100;
        const z = anchor.z + rng.nextFloat() * 200 - 100;
        const radius = rng.nextFloat() * 400;
        const expected = items
          .filter(
            (entry) =>
              Math.hypot(entry.x - x, entry.z - z) <= radius + entry.radius,
          )
          .map((entry) => entry.item);
        const found = grid.queryCircle(x, z, radius);
        const actual = Array.from(grid.results.subarray(0, found));
        expect(actual.sort((a, b) => a - b)).toStrictEqual(expected);
      }
    }
  });
});

describe("pool caps", () => {
  test("never holds more than MAX_ACTIVE_ENEMIES enemies", () => {
    const sim = createSim(toughSetup(500), createFixtureContent());
    const input = createIdleInput();
    let peak = 0;
    for (let tick = 0; tick < 1800; tick += 1) {
      sim.step(fixtureAutopilot(input, tick));
      peak = Math.max(peak, sim.snapshot.enemies.count);
    }
    expect(MAX_ACTIVE_ENEMIES).toBe(80);
    expect(peak).toBe(MAX_ACTIVE_ENEMIES);
  });
});

describe("three-wave smoke fixture", () => {
  test("clears waves 1 to 3 and carries the combat stream", () => {
    const results = runFixtureSmoke(1);
    expect(results.map((result) => [result.wave, result.status])).toStrictEqual([
      [1, "cleared"],
      [2, "cleared"],
      [3, "cleared"],
    ]);
    expect(results[2]!.combatRng).not.toStrictEqual(results[0]!.combatRng);
    expect(results[2]!.level).toBeGreaterThan(FIXTURE_HERO.level);
  });

  test("a cleared wave pays its whole gold budget once", () => {
    const setup = setupFor(1);
    const sim = createSim(setup, createFixtureContent());
    const events = runScripted(sim, 180 * 60);
    const gold = events.reduce(
      (total, event) =>
        event.type === "pickupCollected" && event.kind === "gold"
          ? total + event.amount
          : total,
      0,
    );
    expect(sim.status).toBe("cleared");
    expect(gold).toBe(setup.wave.goldBudget);
    expect(sim.snapshot.remainingHpRatio).toBe(0);
    expect(events.filter((event) => event.type === "waveCleared")).toHaveLength(
      1,
    );
  });
});
