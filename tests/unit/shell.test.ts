import { describe, expect, test, vi } from "vitest";
import {
  FIXED_DT_SECONDS,
  type SimInput,
} from "../../src/contracts/index.ts";
import { RenderEngine } from "../../src/render/index.ts";
import {
  FixedStepClock,
  MAX_FRAME_SECONDS,
} from "../../src/render/loop/fixedStep.ts";
import {
  INTERMISSION_TICKS,
  WaveSession,
} from "../../src/render/loop/waveSession.ts";
import { GameShell } from "../../src/render/shell.ts";
import type { ShellHudState } from "../../src/view-models/shellHudVm.ts";
import { createAutopilot } from "../balance/autopilot.ts";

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
  test("chains the ten Huyen Loi stages to victory and restarts", () => {
    const session = new WaveSession();
    const total = session.enemiesRemaining;
    expect(total).toBeGreaterThan(0);
    expect(session.waveCount).toBe(10);
    const autopilot = createAutopilot("p50", 1);
    const waves = new Set<number>();
    let intermissionTicks = 0;
    for (let tick = 0; tick < 120_000; tick += 1) {
      if (session.phase === "victory" || session.phase === "defeat") break;
      if (session.phase === "intermission") intermissionTicks += 1;
      waves.add(session.wave);
      session.step(autopilot(session.sim.snapshot), () => {});
    }
    expect(session.phase).toBe("victory");
    expect([...waves]).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect(intermissionTicks).toBe(9 * INTERMISSION_TICKS);
    expect(session.enemiesRemaining).toBe(0);
    session.restart();
    expect(session.wave).toBe(1);
    expect(session.phase).toBe("fighting");
    expect(session.enemiesRemaining).toBe(total);
  });
});

function createShell() {
  let pending: ((nowMs: number) => void) | null = null;
  let hudState: Readonly<ShellHudState> | null = null;
  const dashes: boolean[] = [];
  let dashQueued = false;
  const controls = {
    autoAim: true,
    sample(input: SimInput) {
      input.dash = dashQueued;
      dashes.push(dashQueued);
    },
    consumeActions: () => {
      dashQueued = false;
    },
    dispose: vi.fn(),
  };
  const hud = {
    update: (state: Readonly<ShellHudState>) => {
      hudState = state;
    },
    dispose: vi.fn(),
  };
  const cancel = vi.fn();
  const engine = new RenderEngine();
  const shell = new GameShell({
    engine,
    controls,
    hud,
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
    hud,
    cancel,
    dashes,
    frame: (nowMs: number) => pending?.(nowMs),
    pressDash: () => (dashQueued = true),
    tick: () => shell.session.sim.snapshot.tick,
    state: () => hudState!,
  };
}

describe("GameShell", () => {
  test("keeps a queued dash until a frame actually steps the sim", () => {
    const { frame, pressDash, dashes, tick } = createShell();
    frame(0);
    pressDash();
    frame(STEP_MS / 2);
    expect(dashes).toEqual([]);
    frame(STEP_MS * 2);
    expect(dashes).toEqual([true, false]);
    expect(tick()).toBe(2);
  });

  test("freezes the sim while paused and resets on restart", () => {
    const { shell, frame, tick, state } = createShell();
    frame(0);
    frame(50);
    const running = tick();
    shell.togglePause();
    expect(state().paused).toBe(true);
    frame(1000);
    expect(tick()).toBe(running);
    shell.togglePause();
    frame(1000 + STEP_MS);
    expect(tick()).toBe(running + 1);
    shell.restart();
    expect(tick()).toBe(0);
    const { maxHp } = shell.session.sim.snapshot.hero;
    expect(state()).toMatchObject({ wave: 1, paused: false, hp: maxHp });
  });

  test("dispose cancels the frame and releases input and HUD", () => {
    const { shell, controls, hud, cancel } = createShell();
    shell.dispose();
    expect(cancel).toHaveBeenCalledWith(1);
    expect(controls.dispose).toHaveBeenCalled();
    expect(hud.dispose).toHaveBeenCalled();
  });
});
