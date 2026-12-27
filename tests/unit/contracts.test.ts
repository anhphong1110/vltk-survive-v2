import { describe, expect, test } from "vitest";
import {
  addXp,
  affixBit,
  BOSS_SPECS,
  BOSS_WAVES,
  BOSSES,
  canTransition,
  createRng,
  createRngStreams,
  createWorldSnapshot,
  DENSITY_MORPHOLOGIES,
  dmgScale,
  dpsSingle,
  ehpP50,
  ELEMENT_GENERATES,
  ELEMENT_OVERCOMES,
  ELEMENTS,
  ELITE_AFFIXES,
  eliteAffixRange,
  enemyBaseDamage,
  ENHANCE_STEPS,
  EVENTS,
  expectedClearSeconds,
  FIXED_DT_SECONDS,
  GEAR_RARITIES,
  GEAR_SLOTS,
  goldBudget,
  hasAffix,
  HERO_BASE_STATS,
  isBossWave,
  isRngState,
  isRngStreamStates,
  LEGENDARY_EFFECT_SLOTS,
  LEGENDARY_EFFECTS,
  MAX_ACTIVE_ENEMIES,
  MAX_WAVE_SECONDS,
  MIN_WAVE_SECONDS,
  potionPurchaseCap,
  POWER_PROFILES,
  RARITY_SPECS,
  RNG_STREAMS,
  ROUTE_FORKS,
  RUN_PHASES,
  SECT_SPECS,
  seedRngState,
  seedRngStreamStates,
  snapshotRngStreams,
  speedScale,
  suToWorldUnits,
  targetSeconds,
  TOTAL_GOLD_BUDGET,
  totalXpAtLevel,
  waveHp,
  worldUnitsToSu,
  xpToNext,
  ZONE_SPECS,
  zoneOfWave,
  ZONES,
  type ElementId,
  type Rng,
  type RngStreamStates,
} from "../../src/contracts/index.ts";

const SEED = 20261226;
const WAVES = Array.from({ length: 30 }, (_, index) => index + 1);

function draw(rng: Rng, count: number): number[] {
  return Array.from({ length: count }, () => rng.nextUint32());
}

function sum(values: readonly number[]): number {
  return values.reduce((total, value) => total + value, 0);
}

describe("rng streams", () => {
  test("the stream names are the six in the GDD", () => {
    expect([...RNG_STREAMS].sort()).toEqual([
      "combat",
      "event",
      "forge",
      "loot",
      "route",
      "shop",
    ]);
  });

  test("the generator matches the xoshiro128** reference output", () => {
    expect(draw(createRng([1, 2, 3, 4]), 10)).toEqual([
      11520, 0, 5927040, 70819200, 2031721883, 1637235492, 1287239034, 3734860849,
      3729100597, 4258142804,
    ]);
  });

  test.each(RNG_STREAMS)("%s repeats for the same seed", (stream) => {
    const first = createRng(seedRngState(SEED, stream));
    const second = createRng(seedRngState(SEED, stream));
    const other = createRng(seedRngState(SEED + 1, stream));
    const values = draw(first, 200);
    expect(draw(second, 200)).toEqual(values);
    expect(draw(other, 200)).not.toEqual(values);
  });

  test("streams from one seed produce different sequences", () => {
    const streams = createRngStreams(seedRngStreamStates(SEED));
    const sequences = RNG_STREAMS.map((stream) =>
      draw(streams[stream], 8).join(),
    );
    expect(new Set(sequences).size).toBe(RNG_STREAMS.length);
  });

  test.each(RNG_STREAMS)("draining %s leaves the others alone", (drained) => {
    const streams = createRngStreams(seedRngStreamStates(SEED));
    const untouched = createRngStreams(seedRngStreamStates(SEED));
    draw(streams[drained], 500);
    for (const stream of RNG_STREAMS) {
      if (stream === drained) continue;
      expect(draw(streams[stream], 20)).toEqual(draw(untouched[stream], 20));
    }
  });

  test("a JSON round trip mid-run continues every stream", () => {
    const streams = createRngStreams(seedRngStreamStates(SEED));
    RNG_STREAMS.forEach((stream, index) => draw(streams[stream], index * 7 + 1));
    const saved = JSON.stringify(snapshotRngStreams(streams));
    const restored = createRngStreams(JSON.parse(saved) as RngStreamStates);
    for (const stream of RNG_STREAMS) {
      expect(draw(restored[stream], 50)).toEqual(draw(streams[stream], 50));
    }
  });

  test("restore rewinds an existing generator", () => {
    const rng = createRng(seedRngState(SEED, "shop"));
    const state = rng.snapshot();
    const values = draw(rng, 10);
    rng.restore(state);
    expect(draw(rng, 10)).toEqual(values);
  });

  test("floats and integers stay in range and reach every value", () => {
    const rng = createRng(seedRngState(SEED, "loot"));
    const seen = new Set<number>();
    for (let index = 0; index < 2000; index += 1) {
      const float = rng.nextFloat();
      expect(float).toBeGreaterThanOrEqual(0);
      expect(float).toBeLessThan(1);
      seen.add(rng.nextInt(-2, 3));
    }
    expect([...seen].sort((a, b) => a - b)).toEqual([-2, -1, 0, 1, 2]);
  });

  test("invalid states, seeds and ranges are rejected", () => {
    const states = seedRngStreamStates(SEED);
    expect(isRngStreamStates(states)).toBe(true);
    expect(isRngStreamStates({ ...states, forge: undefined })).toBe(false);
    expect(isRngStreamStates(null)).toBe(false);
    expect(isRngState([0, 0, 0, 0])).toBe(false);
    expect(isRngState([1, 2, 3])).toBe(false);
    expect(isRngState([1, 2, 3, -4])).toBe(false);
    expect(isRngState([1, 2, 3, 2 ** 32])).toBe(false);
    expect(() => createRng([0, 0, 0, 0])).toThrow(RangeError);
    expect(() => seedRngState(1.5, "loot")).toThrow(RangeError);
    expect(() => createRng([1, 2, 3, 4]).nextInt(3, 3)).toThrow(RangeError);
  });
});

describe("power curve", () => {
  test.each([
    [1, 28, 122, 1, 1, 1, 1],
    [5, 112, 175, 1.18, 1.04, 1, 1],
    [10, 218, 260, 1.41, 1.09, 1, 1],
    [15, 313, 380, 1.63, 1.14, 1, 2],
    [20, 441, 520, 1.86, 1.19, 1, 2],
    [25, 583, 690, 2.08, 1.24, 2, 2],
    [30, 679, 880, 2.31, 1.29, 2, 2],
  ])("wave %i returns its anchor", (wave, dps, ehp, damage, speed, min, max) => {
    expect(dpsSingle(wave)).toBe(dps);
    expect(ehpP50(wave)).toBe(ehp);
    expect(dmgScale(wave)).toBe(damage);
    expect(speedScale(wave)).toBe(speed);
    expect(eliteAffixRange(wave)).toEqual({ min, max });
  });

  test("values between anchors are log-linear", () => {
    expect(dpsSingle(3)).toBeCloseTo(Math.sqrt(28 * 112), 10);
    expect(ehpP50(3)).toBeCloseTo(Math.sqrt(122 * 175), 10);
    expect(dpsSingle(27)).toBeCloseTo(583 * (679 / 583) ** 0.4, 8);
  });

  test("every scaling stat rises on every wave", () => {
    for (const stat of [dpsSingle, ehpP50, dmgScale, speedScale]) {
      for (const wave of WAVES.slice(1)) {
        expect(stat(wave)).toBeGreaterThan(stat(wave - 1));
      }
    }
  });

  test("p90 to p25 DPS stays within 1.70x around p50", () => {
    for (const wave of WAVES) {
      const ratio = dpsSingle(wave, "p90") / dpsSingle(wave, "p25");
      expect(ratio).toBeCloseTo(1.7, 10);
      expect(dpsSingle(wave, "p25")).toBeLessThan(dpsSingle(wave));
      expect(dpsSingle(wave, "p90")).toBeGreaterThan(dpsSingle(wave));
    }
  });

  test("target times match the GDD endpoints", () => {
    expect(targetSeconds(1)).toBe(76);
    expect(targetSeconds(29)).toBe(108);
    expect(targetSeconds(5)).toBe(88);
    expect(targetSeconds(30)).toBe(125);
  });

  test.each(POWER_PROFILES)("%s clears all waves in 60-180s", (profile) => {
    for (const wave of WAVES) {
      const morphologies = isBossWave(wave)
        ? (["boss"] as const)
        : DENSITY_MORPHOLOGIES;
      for (const morphology of morphologies) {
        const seconds = expectedClearSeconds(wave, morphology, profile);
        expect(seconds).toBeGreaterThanOrEqual(MIN_WAVE_SECONDS);
        expect(seconds).toBeLessThanOrEqual(MAX_WAVE_SECONDS);
        if (profile === "p50") {
          expect(seconds).toBeCloseTo(targetSeconds(wave), 1);
        }
      }
    }
  });

  test("wave HP follows the budget formula", () => {
    expect(waveHp(1, "swarm")).toBe(8736);
    expect(waveHp(1, "standard")).toBe(6216);
    expect(waveHp(1, "elite")).toBe(3192);
    expect(waveHp(5, "boss")).toBe(10046);
  });

  test("the gold budget totals 11,895g with 9,605g usable at p50", () => {
    const budgets = WAVES.map(goldBudget);
    expect(sum(budgets)).toBe(11_895);
    expect(TOTAL_GOLD_BUDGET).toBe(11_895);
    expect(Math.round(sum(budgets.slice(0, 29)) * 0.85)).toBe(9605);
    expect([1, 5, 29, 30].map(goldBudget)).toEqual([120, 170, 680, 595]);
  });

  test("enemy damage combines the zone base with the wave scale", () => {
    expect(enemyBaseDamage(1)).toBe(12);
    expect(enemyBaseDamage(10)).toBeCloseTo(28.2, 10);
    expect(enemyBaseDamage(30)).toBeCloseTo(110.88, 10);
  });

  test.each([0, 31, 1.5, Number.NaN])("wave %d is rejected", (wave) => {
    expect(() => dpsSingle(wave)).toThrow(RangeError);
    expect(() => targetSeconds(wave)).toThrow(RangeError);
    expect(() => goldBudget(wave)).toThrow(RangeError);
    expect(() => zoneOfWave(wave)).toThrow(RangeError);
  });
});

describe("hero and experience", () => {
  test("base stats match the GDD", () => {
    expect(HERO_BASE_STATS).toEqual({
      maxHp: 120,
      armor: 2,
      moveSpeed: 240,
      dashDistance: 160,
      dashCooldownSeconds: 2.2,
      dashInvulnerableSeconds: 0.18,
    });
  });

  test("the XP curve matches the GDD formula", () => {
    expect([1, 2, 3, 10, 20].map(xpToNext)).toEqual([56, 81, 112, 465, 1395]);
    expect(() => xpToNext(0)).toThrow(RangeError);
  });

  test("gained XP carries over several levels", () => {
    expect(addXp({ level: 1, xp: 0 }, 55)).toEqual({ level: 1, xp: 55 });
    expect(addXp({ level: 1, xp: 55 }, 1)).toEqual({ level: 2, xp: 0 });
    expect(addXp({ level: 1, xp: 0 }, totalXpAtLevel(12) + 5)).toEqual({
      level: 12,
      xp: 5,
    });
    expect(() => addXp({ level: 1, xp: 0 }, Number.NaN)).toThrow(RangeError);
  });
});

describe("content structure", () => {
  test("simulation constants match the GDD", () => {
    expect(FIXED_DT_SECONDS * 60).toBe(1);
    expect(MAX_ACTIVE_ENEMIES).toBe(80);
    expect(suToWorldUnits(50)).toBe(1);
    expect(worldUnitsToSu(2)).toBe(100);
  });

  test.each([ELEMENT_GENERATES, ELEMENT_OVERCOMES])(
    "each element relation is one five-step cycle",
    (relation) => {
      const visited = new Set<ElementId>();
      let element: ElementId = "kim";
      for (let step = 0; step < ELEMENTS.length; step += 1) {
        visited.add(element);
        element = relation[element];
      }
      expect(visited.size).toBe(5);
      expect(element).toBe("kim");
    },
  );

  test("zones cover the 30 waves without gaps", () => {
    const covered = ZONES.flatMap((zone) =>
      WAVES.filter((wave) => zoneOfWave(wave) === zone),
    );
    expect(covered).toEqual(WAVES);
    expect([7, 8, 15, 16, 23, 24].map(zoneOfWave)).toEqual([1, 2, 2, 3, 3, 4]);
    for (const zone of ZONES) {
      expect(zoneOfWave(ZONE_SPECS[zone].firstWave)).toBe(zone);
      expect(zoneOfWave(ZONE_SPECS[zone].lastWave)).toBe(zone);
    }
  });

  test("each boss wave has one boss and one route fork leading to it", () => {
    expect(BOSSES.map((boss) => BOSS_SPECS[boss].wave)).toEqual(BOSS_WAVES);
    expect(ROUTE_FORKS.map((fork) => fork.bossWave)).toEqual(BOSS_WAVES);
    for (const fork of ROUTE_FORKS) {
      expect(fork.firstWave).toBe(fork.afterWave + 1);
      expect(fork.lastWave).toBe(fork.bossWave - 1);
    }
  });

  test("the roster has 16 distinct skills and 9 events", () => {
    const skills = Object.values(SECT_SPECS).flatMap((sect) => [
      ...sect.activeSkills,
      ...sect.buffSkills,
    ]);
    expect(new Set(skills).size).toBe(16);
    expect(new Set(EVENTS).size).toBe(9);
  });

  test("the 10 legendary effects cover each slot twice", () => {
    for (const slot of GEAR_SLOTS) {
      const effects = LEGENDARY_EFFECTS.filter(
        (effect) => LEGENDARY_EFFECT_SLOTS[effect] === slot,
      );
      expect(effects).toHaveLength(2);
    }
  });

  test("rarity drop rates add up to one in the first and last zone", () => {
    const specs = GEAR_RARITIES.map((rarity) => RARITY_SPECS[rarity]);
    expect(sum(specs.map((spec) => spec.firstZoneDropRate))).toBeCloseTo(1, 10);
    expect(sum(specs.map((spec) => spec.lastZoneDropRate))).toBeCloseTo(1, 10);
  });

  test("enhancement reaches +36% at +5 and +52% at +8", () => {
    const bonuses = ENHANCE_STEPS.map((step) => step.bonusPct);
    expect(sum(bonuses.slice(0, 5))).toBeCloseTo(0.36, 10);
    expect(sum(bonuses)).toBeCloseTo(0.52, 10);
  });

  test("potion caps open up by zone until the hard cap", () => {
    expect(ZONES.map((zone) => potionPurchaseCap("lucDan", zone))).toEqual([
      2, 3, 3, 3,
    ]);
    expect(potionPurchaseCap("thietDan", 4)).toBe(2);
  });

  test("the eight affixes share a byte mask without overlap", () => {
    const mask = affixBit("tanKhi") | affixBit("phanChan");
    expect(ELITE_AFFIXES.filter((affix) => hasAffix(mask, affix))).toEqual([
      "tanKhi",
      "phanChan",
    ]);
    const all = ELITE_AFFIXES.reduce((bits, id) => bits | affixBit(id), 0);
    expect(all).toBe(0xff);
  });

  test("every run phase is reachable and only run endings are terminal", () => {
    for (const phase of RUN_PHASES) {
      expect(RUN_PHASES.some((from) => canTransition(from, phase))).toBe(true);
      const terminal = !RUN_PHASES.some((to) => canTransition(phase, to));
      expect(terminal).toBe(phase === "victory" || phase === "gameOver");
    }
  });

  test("world snapshots do not share entity buffers", () => {
    const first = createWorldSnapshot();
    const second = createWorldSnapshot();
    first.enemies.x[0] = 42;
    expect(second.enemies.x[0]).toBe(0);
    expect(first.enemies.x).toHaveLength(MAX_ACTIVE_ENEMIES);
  });
});
