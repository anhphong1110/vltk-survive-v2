import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";
import {
  createGameContent,
  createSimulatedGear,
  Run,
} from "../../src/sim/index.ts";
import { HudChangeDetector } from "../../src/view-models/hud/hudChanges.ts";
import {
  buffActiveRatio,
  createHudVm,
  updateHudVm,
  type HudVm,
} from "../../src/view-models/hud/hudVm.ts";
import { skillSpec } from "../../src/view-models/shared/labels.ts";
import { createAutopilot } from "../balance/autopilot.ts";

const TIMER_NAMES = /elapsed|timer|countdown|waveSeconds|clearSeconds/i;
const HUD_SOURCES = ["src/ui/hud", "src/ui/screens/AppRoot.tsx"];

function createRun(): Run {
  const content = createGameContent();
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

function changedValue(value: unknown): unknown {
  if (typeof value === "boolean") return !value;
  if (typeof value === "number") return value + 1;
  if (Array.isArray(value)) return [...value, 1];
  return `${value}!`;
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
      drawCalls: 0,
      elementId: "tho",
    });
    expect(vm.hp).toBe(vm.maxHp);
    expect(vm.skills).toHaveLength(4);
    expect(vm.buffs).toHaveLength(2);
    expect(vm.skills[0]!.name).not.toBe("");
    expect(vm.bosses).toEqual([]);
    expect(vm.skills.map((slot) => slot.elementId)).toEqual(
      Array(4).fill("tho"),
    );
  });

  test("reuses the same objects and tracks progress", () => {
    const run = createRun();
    const vm = read(run);
    const { skills, bosses, dash } = vm;
    play(run, 600);
    read(run, vm);
    expect(vm.skills).toBe(skills);
    expect(vm.bosses).toBe(bosses);
    expect(vm.dash).toBe(dash);
    expect(vm.waveRatio).toBeGreaterThan(0);
  });

  test("reports a change only when a visible value moves", () => {
    const run = createRun();
    const vm = read(run);
    const changes = new HudChangeDetector();
    expect(changes.changed(vm)).toBe(true);
    expect(changes.changed(read(run, vm))).toBe(false);
    vm.gold += 1;
    expect(changes.changed(vm)).toBe(true);
    vm.skills[0]!.ratio = 0.5;
    expect(changes.changed(vm)).toBe(true);
    vm.bosses.push(vm.bossPool[0]!);
    expect(changes.changed(vm)).toBe(true);
    expect(changes.changed(vm)).toBe(false);
  });

  test("notices a change in every visible field", () => {
    const vm = createHudVm();
    vm.bosses.push(...vm.bossPool);
    const changes = new HudChangeDetector();
    changes.changed(vm);
    const targets = [vm, vm.dash, ...vm.skills, ...vm.buffs, ...vm.bosses];
    for (const target of targets) {
      for (const [key, value] of Object.entries(target)) {
        const nested = typeof value === "object" && value !== null;
        if (nested && key !== "thresholds") continue;
        Reflect.set(target, key, changedValue(value));
        expect(changes.changed(vm), key).toBe(true);
      }
    }
    vm.bosses[0]!.thresholds = [...vm.bosses[0]!.thresholds];
    expect(changes.changed(vm)).toBe(false);
  });

  test("measures the buff arc against the buff duration", () => {
    expect(buffActiveRatio("hoTheLoiCuong", 0)).toBe(0);
    const spec = skillSpec("hoTheLoiCuong");
    if (spec?.kind !== "buff") throw new Error("expected a buff");
    expect(
      buffActiveRatio("hoTheLoiCuong", spec.durationSeconds / 4),
    ).toBeCloseTo(0.25);
  });

  test("keeps live health while a mid-stage level-up is open", () => {
    const run = createRun();
    const autopilot = createAutopilot("p50", 1);
    while (run.phase === "combat") run.step(autopilot(run.sim.snapshot));
    expect(run.phase).toBe("levelUp");
    expect(read(run).hp).toBe(Math.ceil(run.sim.snapshot.hero.hp));
  });
});

describe("twin boss hp bars", () => {
  test("tracks the health of both brothers", () => {
    const content = createGameContent();
    const loadout = createSimulatedGear(content);
    const run = new Run({ seed: 3, content, loadout, firstWave: 15 });
    play(run, 1);
    const { enemies } = run.sim.snapshot;
    const initial = read(run).bosses;
    expect(initial).toHaveLength(2);
    expect(initial[0]!.hpRatio).toBeCloseTo(1, 5);
    expect(initial[1]!.hpRatio).toBeCloseTo(1, 5);

    enemies.hpRatio[1] = 0.5;

    const updated = read(run).bosses;
    expect(updated[0]!.hpRatio).toBeCloseTo(1, 5);
    expect(updated[1]!.hpRatio).toBeCloseTo(0.5, 5);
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
