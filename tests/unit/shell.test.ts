import { describe, expect, test, vi } from "vitest";
import {
  FIXED_DT_SECONDS,
  type SimInput,
} from "../../src/contracts/index.ts";
import { RenderEngine } from "../../src/render/index.ts";
import { createSimulatedGear, createGameContent } from "../../src/sim/index.ts";
import {
  FixedStepClock,
  MAX_FRAME_SECONDS,
} from "../../src/render/loop/fixedStep.ts";
import { WaveSession } from "../../src/render/loop/waveSession.ts";
import { GameShell } from "../../src/render/shell.ts";
import { MemoryStorageAdapter, createSaveStore } from "../../src/save/index.ts";
import type { AppVm } from "../../src/view-models/app/appModel.ts";
import { createAutopilot } from "../balance/autopilot.ts";
import { spendSkillPoints } from "../balance/spendPoints.ts";

const STEP_MS = FIXED_DT_SECONDS * 1000;

describe("FixedStepClock", () => {
  test("runs one step per 60Hz frame and carries the remainder", () => {
    const clock = new FixedStepClock();
    expect(clock.advance(1000)).toBe(0);
    expect(clock.advance(1000 + STEP_MS)).toBe(1);
    expect(clock.advance(1000 + STEP_MS * 1.5)).toBe(0);
    expect(clock.alpha).toBeCloseTo(0.5);
    expect(clock.advance(1000 + STEP_MS * 2)).toBe(1);
  });

  test("clamps long stalls and does not replay held time", () => {
    const clock = new FixedStepClock();
    clock.advance(0);
    expect(clock.advance(5000)).toBe(
      Math.floor(MAX_FRAME_SECONDS / FIXED_DT_SECONDS + 1e-6),
    );
    clock.hold(60000);
    expect(clock.advance(60000 + STEP_MS)).toBe(1);
  });
});

describe("WaveSession", () => {
  test("chains the thirty Huyen Loi stages to victory and restarts", () => {
    const session = new WaveSession(
      1,
      createSimulatedGear(createGameContent()),
    );
    const total = session.enemiesRemaining;
    expect(total).toBeGreaterThan(0);
    expect(session.waveCount).toBe(30);
    const autopilot = createAutopilot("p50", 1);
    const waves = new Set<number>();
    let intermissions = 0;
    for (let tick = 0; tick < 500_000; tick += 1) {
      if (session.phase === "victory" || session.phase === "defeat") break;
      if (session.phase === "intermission") {
        intermissions += 1;
        session.run.autoResolveJourney();
        spendSkillPoints(session.run);
        session.startNextWave();
      }
      waves.add(session.wave);
      session.step(autopilot(session.sim.snapshot), () => {});
    }
    expect(session.phase).toBe("victory");
    expect([...waves]).toEqual(Array.from({ length: 30 }, (_, i) => i + 1));
    expect(intermissions).toBe(29);
    expect(session.enemiesRemaining).toBe(0);
    session.restart();
    expect(session.wave).toBe(1);
    expect(session.phase).toBe("fighting");
    expect(session.enemiesRemaining).toBe(total);
  }, 60_000);
});

function createShell() {
  let pending: ((nowMs: number) => void) | null = null;
  let latest: Readonly<AppVm> | null = null;
  const dashes: boolean[] = [];
  let dashQueued = false;
  let active = true;
  const controls = {
    autoAim: true,
    applyAutoAim: () => {},
    sample(input: SimInput) {
      input.dash = dashQueued;
      dashes.push(dashQueued);
    },
    consumeActions: () => {
      dashQueued = false;
    },
    setActive: (next: boolean) => {
      active = next;
    },
    dispose: vi.fn(),
  };
  let updates = 0;
  const ui = {
    update: (vm: Readonly<AppVm>) => {
      latest = vm;
      updates += 1;
    },
    dispose: vi.fn(),
  };
  const cancel = vi.fn();
  const shell = new GameShell({
    engine: new RenderEngine(),
    controls,
    ui,
    store: createSaveStore(new MemoryStorageAdapter()),
    touch: false,
    nextSeed: () => 7,
    scheduler: {
      request: (frame) => {
        pending = frame;
        return 1;
      },
      cancel,
    },
  });
  shell.start();
  return {
    shell,
    controls,
    ui,
    cancel,
    dashes,
    frame: (nowMs: number) => pending?.(nowMs),
    pressDash: () => (dashQueued = true),
    tick: () => shell.session.sim.snapshot.tick,
    active: () => active,
    vm: () => latest!,
    updates: () => updates,
  };
}

function startStage(shell: GameShell): void {
  shell.dispatch({ type: "newRun" });
  shell.dispatch({ type: "chooseSect", sectId: "huyenLoi" });
}

describe("GameShell", () => {
  test("stays frozen on the title and school screens", () => {
    const { shell, frame, tick, active, vm } = createShell();
    frame(0);
    frame(500);
    expect(vm().screen).toBe("title");
    expect(active()).toBe(false);
    shell.dispatch({ type: "newRun" });
    frame(1000);
    expect(vm().screen).toBe("sectSelect");
    expect(tick()).toBe(0);
  });

  test("publishes static screens only on dispatch", () => {
    const { shell, frame, updates } = createShell();
    const playFrames = (from: number) => {
      for (let index = 0; index < 20; index += 1) frame(from + index * 100);
    };
    let published = updates();
    playFrames(0);
    expect(updates()).toBe(published);
    startStage(shell);
    shell.dispatch({ type: "pause" });
    published = updates();
    playFrames(5000);
    expect(updates()).toBe(published);
    shell.dispatch({ type: "back" });
    published = updates();
    playFrames(10_000);
    expect(updates()).toBeGreaterThan(published);
  });

  test("keeps a queued dash until a frame actually steps the sim", () => {
    const { shell, frame, pressDash, dashes, tick } = createShell();
    startStage(shell);
    frame(0);
    pressDash();
    frame(STEP_MS / 2);
    expect(dashes).toEqual([]);
    frame(STEP_MS * 2);
    expect(dashes).toEqual([true, false]);
    expect(tick()).toBe(2);
  });

  test("freezes the sim while paused and resets on a confirmed restart", () => {
    const { shell, frame, tick, active, vm } = createShell();
    startStage(shell);
    frame(0);
    frame(50);
    const running = tick();
    shell.dispatch({ type: "back" });
    expect(vm().overlay).toBe("pause");
    expect(active()).toBe(false);
    frame(1000);
    expect(tick()).toBe(running);
    shell.dispatch({ type: "openSettings" });
    frame(1500);
    expect(vm().overlay).toBe("settings");
    expect(tick()).toBe(running);
    shell.dispatch({ type: "back" });
    shell.dispatch({ type: "back" });
    expect(active()).toBe(true);
    expect(vm().resuming).toBe(true);
    frame(1600);
    frame(2599);
    expect(tick()).toBe(running);
    frame(2600);
    expect(vm().resuming).toBe(false);
    frame(2600 + STEP_MS);
    expect(tick()).toBe(running + 1);
    shell.dispatch({ type: "restart" });
    expect(vm().confirm).toBe("restart");
    frame(3000);
    expect(tick()).toBe(running + 1);
    shell.dispatch({ type: "confirm" });
    expect(tick()).toBe(0);
    const { maxHp } = shell.session.sim.snapshot.hero;
    expect(vm()).toMatchObject({ overlay: null, confirm: null });
    expect(vm().hud).toMatchObject({ stage: 1, hp: maxHp });
  });

  test("counts down again after cancelling an in-combat restart", () => {
    const { shell, frame, tick, vm, pressDash, dashes } = createShell();
    startStage(shell);
    frame(0);
    frame(50);
    const running = tick();
    shell.dispatch({ type: "restart" });
    expect(vm().confirm).toBe("restart");
    expect(shell.paused).toBe(true);
    pressDash();
    shell.dispatch({ type: "back" });
    expect(vm()).toMatchObject({ confirm: null, resuming: true });
    frame(1000);
    frame(1999);
    expect(tick()).toBe(running);
    frame(2000);
    expect(vm().resuming).toBe(false);
    frame(2000 + STEP_MS);
    expect(tick()).toBe(running + 1);
    expect(dashes.at(-1)).toBe(false);
  });

  test("dispose cancels the frame and releases input and UI", () => {
    const { shell, controls, ui, cancel } = createShell();
    shell.dispose();
    expect(cancel).toHaveBeenCalledWith(1);
    expect(controls.dispose).toHaveBeenCalled();
    expect(ui.dispose).toHaveBeenCalled();
  });
});
