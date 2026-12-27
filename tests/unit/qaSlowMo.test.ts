import { describe, expect, test } from "vitest";
import {
  FIXED_DT_SECONDS,
  SECTS,
  type SectId,
} from "../../src/contracts/index.ts";
import { MAX_FRAME_SECONDS } from "../../src/render/loop/fixedStep.ts";
import { PERF_WINDOW_FRAMES } from "../../src/render/perf/perfMonitor.ts";
import { createSaveStore, MemoryStorageAdapter } from "../../src/save/index.ts";
import { createAutopilot } from "../balance/autopilot.ts";
import { createHeadlessShell } from "./qa.shell.ts";

const FRAMES = 900;

type FrameGap = (frame: number) => number;

const wobble = (frame: number) => ((frame * 37) % 11) / 5 - 1;

const PACES: readonly (readonly [string, FrameGap])[] = [
  ["a 60Hz desktop", (frame) => 1000 / 60 + 0.6 * wobble(frame)],
  ["a 30Hz phone", (frame) => 1000 / 30 + 2 * wobble(frame)],
  [
    "a 60Hz desktop with hitches",
    (frame) => (frame % 45 === 0 ? 90 : frame % 7 === 0 ? 40 : 1000 / 60),
  ],
  [
    "a 30Hz phone with hitches",
    (frame) => (frame % 60 === 0 ? 80 : 1000 / 30 + 2 * wobble(frame)),
  ],
];

function startShell(sect: SectId) {
  const autopilot = createAutopilot("p50", 3);
  const store = createSaveStore(new MemoryStorageAdapter());
  store.save("meta", {
    unlockedSects: [...SECTS],
    unlockedRelics: [],
    highestBossWaveDefeated: 10,
  });
  const headless = createHeadlessShell({
    store,
    sample: (input, shell) => {
      const { hero } = shell.session.sim.snapshot;
      hero.hp = hero.maxHp;
      Object.assign(input, autopilot(shell.session.sim.snapshot));
    },
  });
  const { shell } = headless;
  shell.dispatch({ type: "newRun" });
  shell.dispatch({ type: "chooseSect", sectId: sect });
  expect(shell.session.run.hero.sectId).toBe(sect);
  return headless;
}

describe.each(SECTS)("slow motion for %s", (sect) => {
  test.each(PACES)("stays within five percent on %s", (_name, gap) => {
    const { shell, engine, frame } = startShell(sect);
    frame(0);
    frame();
    let steps = 0;
    let wallMs = 0;
    let worstSteps = 0;
    let worstRatio = 0;
    for (let index = 1; index <= FRAMES; index += 1) {
      const ran = frame(gap(index));
      steps += ran;
      wallMs += gap(index);
      worstSteps = Math.max(worstSteps, ran);
      if (index >= PERF_WINDOW_FRAMES) {
        worstRatio = Math.max(worstRatio, engine.perf.sample().slowMoRatio);
      }
      if (shell.session.phase === "levelUp") {
        shell.session.autoResolveLevelUps();
      }
      expect(shell.session.phase).toBe("fighting");
    }
    shell.dispose();
    expect(worstSteps).toBeLessThanOrEqual(4);
    expect(worstRatio).toBeGreaterThan(0.95);
    expect(worstRatio).toBeLessThanOrEqual(1.05);
    expect(wallMs / 1000 / (steps * FIXED_DT_SECONDS)).toBeLessThanOrEqual(
      1.05,
    );
  });
});

test("a one second stall runs one clamped frame, not a catch-up burst", () => {
  const { shell, frame } = startShell("huyenLoi");
  frame(0);
  frame();
  const clamped = Math.round(MAX_FRAME_SECONDS / FIXED_DT_SECONDS);
  expect(frame(1000)).toBeLessThanOrEqual(clamped);
  expect(frame()).toBeLessThanOrEqual(2);
  shell.dispose();
});
