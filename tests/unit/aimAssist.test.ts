import { describe, expect, test } from "vitest";
import {
  ENTITY_FLAGS,
  FIXED_DT_SECONDS,
  type SectId,
  type SimInput,
  type WorldSnapshot,
} from "../../src/contracts/index.ts";
import { SandboxRunFactory } from "../../src/debug/sandboxRun.ts";
import { createGameContent } from "../../src/sim/index.ts";
import {
  AIM_ASSIST_CONE_RADIANS,
  assistTarget,
  type AssistPool,
} from "../../src/sim/skills/aimAssist.ts";
import { createAutopilot } from "../balance/autopilot.ts";

const RANGE = 300;
const STAGES = [5, 12, 22];
const SEEDS = Array.from({ length: 12 }, (_, index) => index + 1);
const TICKS = 30 / FIXED_DT_SECONDS;
const STICK_ERROR_RADIANS = 0.2;

function pool(
  enemies: readonly (readonly [x: number, z: number, flags: number])[],
): AssistPool {
  return {
    count: enemies.length,
    isAlive: () => true,
    baseFlags: Uint16Array.from(enemies, (enemy) => enemy[2]),
    buffer: {
      x: Float32Array.from(enemies, (enemy) => enemy[0]),
      z: Float32Array.from(enemies, (enemy) => enemy[1]),
      radius: new Float32Array(enemies.length),
    },
  } as unknown as AssistPool;
}

function at(degrees: number, distance: number, flags = 0) {
  const radians = (degrees * Math.PI) / 180;
  return [
    Math.cos(radians) * distance,
    Math.sin(radians) * distance,
    flags,
  ] as const;
}

describe("aim assist", () => {
  const pick = (enemies: AssistPool) =>
    assistTarget(enemies, 0, 0, 1, 0, RANGE);

  test("snaps only inside the 15 degree cone and skill range", () => {
    expect(AIM_ASSIST_CONE_RADIANS).toBeCloseTo(Math.PI / 12);
    expect(pick(pool([at(14, 100)]))).toBe(0);
    expect(pick(pool([at(16, 100)]))).toBe(-1);
    expect(pick(pool([at(0, RANGE + 1)]))).toBe(-1);
  });

  test("prefers boss, then elite, then the nearest enemy", () => {
    const near = at(0, 50);
    const elite = at(5, 150, ENTITY_FLAGS.elite);
    const boss = at(-5, 250, ENTITY_FLAGS.boss);
    expect(pick(pool([near, elite, boss]))).toBe(2);
    expect(pick(pool([near, elite]))).toBe(1);
    expect(pick(pool([at(0, 80), near]))).toBe(1);
  });
});

function pointStick(
  input: SimInput,
  world: Readonly<WorldSnapshot>,
  tick: number,
): void {
  const { enemies, hero } = world;
  let best = Infinity;
  let angle = Number.NaN;
  for (let slot = 0; slot < enemies.count; slot += 1) {
    const dx = enemies.x[slot]! - hero.x;
    const dz = enemies.z[slot]! - hero.z;
    if (dx * dx + dz * dz >= best) continue;
    best = dx * dx + dz * dz;
    angle = Math.atan2(dz, dx);
  }
  if (Number.isNaN(angle)) return;
  angle += Math.sin(tick / 37) * STICK_ERROR_RADIANS;
  input.autoAim = false;
  input.aimAssist = true;
  input.aimX = Math.cos(angle);
  input.aimZ = Math.sin(angle);
}

const content = createGameContent();

function damageDealt(
  manual: boolean,
  sect: SectId,
  stage: number,
  seed: number,
): number {
  const run = new SandboxRunFactory(content, seed).create(sect, stage);
  const autopilot = createAutopilot("p50", seed);
  let damage = 0;
  for (let tick = 0; tick < TICKS; tick += 1) {
    run.autoResolveLevelUps();
    if (run.phase !== "combat") break;
    const { hero } = run.sim.snapshot;
    hero.hp = hero.maxHp;
    const input = autopilot(run.sim.snapshot);
    input.autoAim = true;
    input.aimX = 0;
    input.aimZ = 0;
    if (manual) pointStick(input, run.sim.snapshot, tick);
    run.step(input, (event) => {
      if (event.type === "enemyDamaged") damage += event.amount;
    });
  }
  return damage;
}

describe.each(["huyenLoi", "lietHoa"] as const)("%s", (sect) => {
  test.each(STAGES)(
    "auto and assisted manual aim deal damage within 5% on stage %i",
    (stage) => {
      let auto = 0;
      let manual = 0;
      for (const seed of SEEDS) {
        auto += damageDealt(false, sect, stage, seed);
        manual += damageDealt(true, sect, stage, seed);
      }
      expect(auto).toBeGreaterThan(0);
      expect(Math.abs(manual - auto) / auto).toBeLessThanOrEqual(0.05);
    },
    120_000,
  );
});
