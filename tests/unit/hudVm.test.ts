import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";
import {
  createHuyenLoiContent,
  createSimulatedGear,
  Run,
} from "../../src/sim/index.ts";
import {
  createHudVm,
  updateHudVm,
  type HudVm,
} from "../../src/view-models/hudVm.ts";
import { createAutopilot } from "../balance/autopilot.ts";

const TIMER_NAMES = /elapsed|timer|countdown|waveSeconds|clearSeconds/i;
const HUD_SOURCES = ["src/ui/hud", "src/ui/screens/AppRoot.tsx"];

function createRun(): Run {
  const content = createHuyenLoiContent();
  const loadout = createSimulatedGear(content);
  return new Run({ seed: 3, content, loadout });
}

function read(run: Run, vm: HudVm = createHudVm()): HudVm {
  updateHudVm(vm, {
    run,
    autoAim: true,
    showPerf: false,
    fps: 60,
    drawCalls: 12,
  });
  return vm;
}

function play(run: Run, ticks: number): void {
  const autopilot = createAutopilot("p50", 1);
  for (let tick = 0; tick < ticks; tick += 1) {
    run.autoResolveLevelUps();
    run.step(autopilot(run.sim.snapshot));
  }
}

function sourcesOf(path: string): string[] {
  if (path.endsWith(".tsx")) return [path];
  return readdirSync(path).map((name) => `${path}/${name}`);
}

describe("hud view model", () => {
  test("describes the hero, stage and skill slots", () => {
    const run = createRun();
    const vm = read(run);
    expect(vm).toMatchObject({
      stage: 1,
      stageCount: 30,
      zone: "Trúc Lâm Hắc Phong",
      level: 1,
      gold: 0,
      waveRatio: 0,
      drawCalls: 12,
    });
    expect(vm.hp).toBe(vm.maxHp);
    expect(vm.skills).toHaveLength(4);
    expect(vm.buffs).toHaveLength(2);
    expect(vm.skills[0]!.name).not.toBe("");
    expect(vm.boss.visible).toBe(false);
  });

  test("reuses the same objects and tracks progress", () => {
    const run = createRun();
    const vm = read(run);
    const { skills, boss, dash } = vm;
    play(run, 600);
    read(run, vm);
    expect([vm.skills, vm.boss, vm.dash]).toEqual([skills, boss, dash]);
    expect(vm.skills).toBe(skills);
    expect(vm.waveRatio).toBeGreaterThan(0);
  });

  test("keeps live health while a mid-stage level-up is open", () => {
    const run = createRun();
    const autopilot = createAutopilot("p50", 1);
    while (run.phase === "combat") run.step(autopilot(run.sim.snapshot));
    expect(run.phase).toBe("levelUp");
    expect(read(run).hp).toBe(Math.ceil(run.sim.snapshot.hero.hp));
  });
});

describe("twin boss hp bar", () => {
  test("combines the health of both brothers", () => {
    const content = createHuyenLoiContent();
    const loadout = createSimulatedGear(content);
    const run = new Run({ seed: 3, content, loadout, firstWave: 15 });
    play(run, 1);
    const { enemies } = run.sim.snapshot;
    expect(read(run).boss.hpRatio).toBeCloseTo(1, 5);

    enemies.hpRatio[1] = 0.5;

    expect(read(run).boss.hpRatio).toBeCloseTo(0.75, 5);
  });
});

describe("no wave timer", () => {
  test("has no time field on the hud view model", () => {
    const keys = JSON.stringify(read(createRun()), (key, value) => {
      expect(key).not.toMatch(TIMER_NAMES);
      return value;
    });
    expect(keys).toContain("waveRatio");
  });

  test("renders the same hud when only the elapsed time differs", () => {
    const run = createRun();
    const before = structuredClone(read(run));
    (run.sim.snapshot as { elapsedSeconds: number }).elapsedSeconds += 90;
    expect(read(run)).toEqual(before);
  });

  test("never references a clock from the hud components", () => {
    for (const path of HUD_SOURCES.flatMap(sourcesOf)) {
      expect(readFileSync(path, "utf8"), path).not.toMatch(TIMER_NAMES);
    }
  });
});
