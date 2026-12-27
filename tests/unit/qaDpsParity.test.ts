import { describe, expect, test } from "vitest";
import {
  FIXED_DT_SECONDS,
  SECTS,
  type SectId,
  type SimInput,
  type WorldSnapshot,
} from "../../src/contracts/index.ts";
import { SandboxRunFactory } from "../../src/debug/sandboxRun.ts";
import { createGameContent } from "../../src/sim/index.ts";
import { createIdleInput } from "../../src/sim/fixture.ts";
import { createAutopilot } from "../balance/autopilot.ts";
import { DEVICES, createRig, type Device } from "./qa.devices.ts";

const STAGES = [5, 12, 22];
const SEEDS = Array.from({ length: 16 }, (_, index) => index + 1);
const TICKS = 30 / FIXED_DT_SECONDS;
const MOUSE_ERROR_RADIANS = 0.05;
const STICK_ERROR_RADIANS = 0.2;

const content = createGameContent();

function nearestBearing(world: Readonly<WorldSnapshot>) {
  const { enemies, hero } = world;
  let distance = Infinity;
  let angle = Number.NaN;
  for (let slot = 0; slot < enemies.count; slot += 1) {
    const dx = enemies.x[slot]! - hero.x;
    const dz = enemies.z[slot]! - hero.z;
    if (Math.hypot(dx, dz) >= distance) continue;
    distance = Math.hypot(dx, dz);
    angle = Math.atan2(dz, dx);
  }
  return Number.isNaN(angle) ? null : { angle, distance };
}

function fightWith(device: Device, sect: SectId, stage: number, seed: number) {
  const run = new SandboxRunFactory(content, seed).create(sect, stage);
  const autopilot = createAutopilot("p50", seed);
  const rig = createRig(device);
  const input: SimInput = createIdleInput();
  const totals = { damage: 0, seconds: 0, manualAim: 0 };
  for (let tick = 0; tick < TICKS; tick += 1) {
    run.autoResolveLevelUps();
    if (run.phase !== "combat") break;
    const { hero } = run.sim.snapshot;
    hero.hp = hero.maxHp;
    const target = nearestBearing(run.sim.snapshot);
    const error =
      device === "mouse" ? MOUSE_ERROR_RADIANS : STICK_ERROR_RADIANS;
    rig.drive(autopilot(run.sim.snapshot), tick, {
      hero,
      angle: target && target.angle + Math.sin(tick / 37) * error,
      distance: target?.distance ?? 0,
    });
    rig.controls.sample(input, hero.x, hero.z);
    if (!input.autoAim) totals.manualAim += 1;
    run.step(input, (event) => {
      if (event.type === "enemyDamaged") totals.damage += event.amount;
    });
    rig.controls.consumeActions();
    totals.seconds += FIXED_DT_SECONDS;
  }
  rig.controls.dispose();
  return { ...totals, mode: rig.controls.inputMode };
}

function measure(device: Device, sect: SectId, stage: number) {
  let damage = 0;
  let seconds = 0;
  let manualAim = 0;
  for (const seed of SEEDS) {
    const fight = fightWith(device, sect, stage, seed);
    expect(fight.mode).toBe(device === "mouse" ? "keyboard" : device);
    damage += fight.damage;
    seconds += fight.seconds;
    manualAim += fight.manualAim;
  }
  expect(damage).toBeGreaterThan(0);
  return { dps: damage / seconds, manualAim };
}

describe.each(SECTS)("DPS parity across input methods for %s", (sect) => {
  test.each(STAGES)(
    "mouse, gamepad and touch stay within five percent on stage %i",
    (stage) => {
      const [mouse, gamepad, touch] = DEVICES.map((device) =>
        measure(device, sect, stage),
      );
      expect(mouse!.manualAim).toBeGreaterThan(0);
      expect(gamepad!.manualAim).toBeGreaterThan(0);
      expect(touch!.manualAim).toBe(0);
      const dps = [mouse!.dps, gamepad!.dps, touch!.dps];
      const spread = Math.max(...dps) / Math.min(...dps) - 1;
      expect(spread, `DPS ${dps.map(Math.round)}`).toBeLessThanOrEqual(0.05);
    },
    60_000,
  );
});
