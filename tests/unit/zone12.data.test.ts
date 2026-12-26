import { describe, expect, test } from "vitest";
import {
  BOSS_SPECS,
  EARLY_TELEGRAPH_LAST_WAVE,
  MIN_EARLY_TELEGRAPH_SECONDS,
} from "../../src/contracts/index.ts";
import {
  B12_BOSSES,
  validateBossSpecs,
  validateEnemySpecs,
  ZONE12_ENEMIES,
} from "../../src/data/index.ts";
import {
  createSimContent,
  registerZone12Content,
} from "../../src/sim/index.ts";
import { createArena } from "./zone12.harness.ts";

const ENEMY_IDS = [
  "enemy:cuocPhi",
  "enemy:noTruc",
  "enemy:thietGiac",
  "enemy:dangDong",
  "enemy:monVe",
  "enemy:tanSu",
] as const;
const BOSS_IDS = ["traiChuHacLam", "hongDangNuongTu"] as const;

describe("zone 1-2 data", () => {
  test("passes the runtime schema validators", () => {
    expect(validateEnemySpecs(ZONE12_ENEMIES)).toEqual([]);
    expect(validateBossSpecs(B12_BOSSES)).toEqual([]);
    expect(ZONE12_ENEMIES.map(({ id }) => id)).toEqual(ENEMY_IDS);
    expect(B12_BOSSES.map(({ id }) => id)).toEqual(BOSS_IDS);
  });

  test("keeps early wave telegraphs readable", () => {
    const early = [
      ...ZONE12_ENEMIES.filter(
        ({ firstWave }) => firstWave <= EARLY_TELEGRAPH_LAST_WAVE,
      ),
      ...B12_BOSSES.filter(({ wave }) => wave <= EARLY_TELEGRAPH_LAST_WAVE),
    ];
    const durations = early.flatMap(({ attacks }) =>
      attacks.map(({ telegraph }) => telegraph.durationSeconds),
    );
    expect(durations.length).toBeGreaterThan(0);
    expect(Math.min(...durations)).toBeGreaterThanOrEqual(
      MIN_EARLY_TELEGRAPH_SECONDS,
    );
  });

  test("matches the boss schedule contract", () => {
    for (const boss of B12_BOSSES) {
      expect(boss.wave).toBe(BOSS_SPECS[boss.id].wave);
      expect(boss.phases[0]!.element).toBe(BOSS_SPECS[boss.id].element);
    }
  });
});

describe("zone 1-2 registration", () => {
  test("registers every enemy and boss into SimContent", () => {
    const content = registerZone12Content(createSimContent());

    expect(content.enemies.all().map(({ id }) => id)).toEqual(ENEMY_IDS);
    expect(content.bosses.all().map(({ id }) => id)).toEqual(BOSS_IDS);
  });

  test.each([1, 7, 8, 14])("runs a natural standard wave %i", (wave) => {
    const arena = createArena({ wave });
    arena.rt.spawnPlan.spawned = 0;

    arena.seconds(20);

    expect(arena.rt.enemies.count).toBeGreaterThan(0);
  });

  test.each([
    [5, "traiChuHacLam"],
    [10, "hongDangNuongTu"],
  ] as const)("spawns the wave %i boss", (wave, bossId) => {
    const arena = createArena({ wave, morphology: "boss" });
    arena.rt.spawnPlan.spawned = 0;

    const spawned = arena
      .seconds(3)
      .flatMap((event) =>
        event.type === "enemySpawned" ? [event.kindId] : [],
      );

    expect(spawned).toContain(bossId);
  });
});
