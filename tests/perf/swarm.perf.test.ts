import { expect, test } from "vitest";
import type {
  SimInput,
  WorldSnapshot,
} from "../../src/contracts/index.ts";
import { P50_START_LEVELS_01_30 } from "../../src/data/waves/w11_30.ts";
import { RenderEngine } from "../../src/render/index.ts";
import { GameShell } from "../../src/render/shell.ts";
import { createSaveStore, MemoryStorageAdapter } from "../../src/save/index.ts";
import { Run } from "../../src/sim/run.ts";
import { startingHero } from "../../src/sim/run/heroStart.ts";
import { referenceBuild } from "../../src/sim/run/referenceBuild.ts";
import { createSimulatedGear } from "../../src/sim/run/simulatedGear.ts";
import { createAutopilot } from "../balance/autopilot.ts";

const VSYNC_MS = 1000 / 60;
const DURATION_MS = 60_000;
const SAMPLE_EVERY_FRAMES = 240;

function createStressShell(stage: number) {
  let pending: (nowMs: number) => void = () => {};
  const autopilot = createAutopilot("p50", 1);
  const engine = new RenderEngine();
  const shell: GameShell = new GameShell({
    engine,
    controls: {
      autoAim: true,
      applyAutoAim: () => {},
      sample: (input: SimInput) => {
        const { hero } = shell.session.sim.snapshot;
        hero.hp = hero.maxHp;
        Object.assign(input, autopilot(shell.session.sim.snapshot));
      },
      consumeActions: () => {},
      setActive: () => {},
      dispose: () => {},
    },
    ui: { update: () => {}, dispose: () => {} },
    store: createSaveStore(new MemoryStorageAdapter()),
    touch: false,
    scheduler: {
      request: (frame) => {
        pending = frame;
        return 1;
      },
      cancel: () => {},
    },
  });
  const { content } = shell.session;
  const start = startingHero("huyenLoi");
  const level = P50_START_LEVELS_01_30[stage - 1]!;
  const hero = referenceBuild(start, level, (id) => content.skills.has(id));
  const loadout = createSimulatedGear(content, { hero: start });
  const reload = () =>
    shell.loadRun(
      new Run({
        seed: 1,
        content,
        loadout,
        hero,
        firstWave: stage,
        morphologyFor: () => "swarm",
      }),
    );
  shell.start();
  reload();
  return {
    shell,
    engine,
    reload,
    frame: (nowMs: number) => pending(nowMs),
  };
}

function burstEveryEnemy(
  engine: RenderEngine,
  world: Readonly<WorldSnapshot>,
  nowMs: number,
): void {
  const { enemies } = world;
  for (let slot = 0; slot < enemies.count; slot += 1) {
    engine.spawnBurst(enemies.x[slot]!, enemies.z[slot]!, 44, slot % 5, nowMs);
  }
}

test.each([22, 29])(
  "keeps stage %i swarms at full speed for 60 seconds",
  (stage) => {
    const { shell, engine, reload, frame } = createStressShell(stage);
    let nowMs = 0;
    let frames = 0;
    let worstSlowMo = 0;
    let worstFps = Infinity;
    let peakEnemies = 0;
    while (nowMs < DURATION_MS) {
      const started = performance.now();
      frame(nowMs);
      nowMs += Math.max(VSYNC_MS, performance.now() - started);
      frames += 1;
      const { session } = shell;
      if (session.phase === "levelUp") session.autoResolveLevelUps();
      if (session.phase !== "fighting" || !shell.model.simulating) reload();
      peakEnemies = Math.max(peakEnemies, session.sim.snapshot.enemies.count);
      burstEveryEnemy(engine, session.sim.snapshot, nowMs);
      if (frames % SAMPLE_EVERY_FRAMES !== 0) continue;
      const stats = engine.perf.sample();
      worstSlowMo = Math.max(worstSlowMo, stats.slowMoRatio);
      worstFps = Math.min(worstFps, stats.p95Fps);
    }
    shell.dispose();
    expect(peakEnemies).toBeGreaterThan(20);
    expect(worstSlowMo).toBeGreaterThan(0);
    expect(worstSlowMo).toBeLessThanOrEqual(1.05);
    expect(worstFps).toBeGreaterThanOrEqual(30);
  },
  120_000,
);
