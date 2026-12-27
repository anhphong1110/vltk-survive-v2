import { describe, expect, test, vi } from "vitest";
import { FIXED_DT_SECONDS } from "../../src/contracts/index.ts";
import {
  FixedStepClock,
  MAX_STEPS_PER_FRAME,
} from "../../src/render/loop/fixedStep.ts";
import {
  RESUME_GRACE_MS,
  ResumeGrace,
} from "../../src/render/loop/resumeGrace.ts";
import { PerfMonitor } from "../../src/render/perf/perfMonitor.ts";
import { bindAutoPause } from "../../src/ui/input/autoPause.ts";

describe("fixed step clamp", () => {
  test("never runs more than four steps after a long frame", () => {
    const clock = new FixedStepClock();
    clock.advance(0);
    expect(clock.advance(500)).toBe(MAX_STEPS_PER_FRAME);
    expect(clock.advance(567)).toBe(MAX_STEPS_PER_FRAME);
  });

  test.each([62, 66, 1000 / 15])(
    "keeps real time at %d ms frames within four steps",
    (frameMs) => {
      const clock = new FixedStepClock();
      clock.advance(0);
      let wall = 0;
      let sim = 0;
      for (let frame = 1; frame <= 600; frame += 1) {
        const steps = clock.advance(frame * frameMs);
        expect(steps).toBeLessThanOrEqual(MAX_STEPS_PER_FRAME);
        wall += clock.elapsedSeconds;
        sim += steps * FIXED_DT_SECONDS;
      }
      expect(wall / sim).toBeCloseTo(1, 3);
    },
  );

  test("reports slow motion as wall time over simulated time", () => {
    const perf = new PerfMonitor();
    expect(perf.sample().slowMoRatio).toBe(1);
    perf.recordSimulation(0.1, 4 * FIXED_DT_SECONDS);
    expect(perf.sample().slowMoRatio).toBeCloseTo(1.5);
    perf.reset();
    expect(perf.sample().slowMoRatio).toBe(1);
  });
});

test("resume grace ends one second after its first frame", () => {
  const grace = new ResumeGrace();
  grace.arm();
  expect(grace.finishes(5000)).toBe(false);
  expect(grace.finishes(4999 + RESUME_GRACE_MS)).toBe(false);
  expect(grace.finishes(5000 + RESUME_GRACE_MS)).toBe(true);
  expect(grace.active).toBe(false);
});

test("auto-pause follows page, window and active gamepad loss", () => {
  const page = Object.assign(new EventTarget(), { hidden: false });
  const view = new EventTarget();
  const pause = vi.fn();
  let gamepadActive = false;
  const dispose = bindAutoPause({
    page,
    view,
    gamepadActive: () => gamepadActive,
    pause,
  });
  page.dispatchEvent(new Event("visibilitychange"));
  view.dispatchEvent(new Event("gamepaddisconnected"));
  expect(pause).not.toHaveBeenCalled();
  page.hidden = true;
  page.dispatchEvent(new Event("visibilitychange"));
  view.dispatchEvent(new Event("blur"));
  gamepadActive = true;
  view.dispatchEvent(new Event("gamepaddisconnected"));
  expect(pause).toHaveBeenCalledTimes(3);
  dispose();
  view.dispatchEvent(new Event("blur"));
  expect(pause).toHaveBeenCalledTimes(3);
});
