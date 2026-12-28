import { afterEach, describe, expect, test, vi } from "vitest";
import {
  REST_CHOICES,
  SECTS,
  TOTAL_WAVES,
  type SectId,
  type SimInput,
} from "../../src/contracts/index.ts";
import { WaveSession } from "../../src/render/loop/waveSession.ts";
import type { GameShell } from "../../src/render/shell.ts";
import { createSaveStore, MemoryStorageAdapter } from "../../src/save/index.ts";
import { createIdleInput } from "../../src/sim/fixture.ts";
import { createAutopilot } from "../balance/autopilot.ts";
import { spendSkillPoints } from "../balance/spendPoints.ts";
import { createHeadlessShell } from "./qa.shell.ts";

const FIGHT_FRAMES = 45;
const DEATH_FRAMES = 3_600;
const BOSS_FRAMES = 24_000;
const NATURAL_BOSS_WAVE = 5;
const MAX_ACTIONS = 600;

interface Plan {
  readonly sect: SectId;
  readonly seed: number;
  readonly dieAtWave?: number;
  readonly naturalWave?: number;
}

const PLANS: readonly Plan[] = [
  { sect: "huyenLoi", seed: 101, naturalWave: NATURAL_BOSS_WAVE },
  { sect: "lietHoa", seed: 202, dieAtWave: 10, naturalWave: NATURAL_BOSS_WAVE },
  { sect: "huyenLoi", seed: 303, dieAtWave: 4 },
  { sect: "lietHoa", seed: 404 },
  { sect: "huyenLoi", seed: 505 },
];

const POOLS = [
  "enemies",
  "projectiles",
  "telegraphs",
  "fields",
  "pickups",
] as const;

function startStore() {
  const store = createSaveStore(new MemoryStorageAdapter());
  store.save("meta", {
    unlockedSects: [...SECTS],
    unlockedRelics: [],
    highestBossWaveDefeated: 10,
  });
  return store;
}

function createPlayer() {
  const idle = createIdleInput();
  const state = {
    dying: false,
    seed: 0,
    autopilot: createAutopilot("p50", 0),
  };
  const sample = (input: SimInput, shell: GameShell) => {
    const { hero } = shell.session.sim.snapshot;
    if (state.dying) return void Object.assign(input, idle);
    hero.hp = hero.maxHp;
    Object.assign(input, state.autopilot(shell.session.sim.snapshot));
  };
  const store = startStore();
  const headless = createHeadlessShell({
    store,
    sample,
    nextSeed: () => state.seed,
  });
  return { ...headless, store, state };
}

type Player = ReturnType<typeof createPlayer>;

function fightWave(player: Player, plan: Plan): void {
  const { shell, frame, state } = player;
  const { session } = shell;
  state.dying = session.wave === plan.dieAtWave;
  const natural = session.wave === plan.naturalWave;
  if (state.dying) session.sim.snapshot.hero.hp = 1;
  let limit = FIGHT_FRAMES;
  if (state.dying) limit = DEATH_FRAMES;
  if (natural) limit = BOSS_FRAMES;
  for (let index = 0; index < limit; index += 1) {
    if (session.phase !== "fighting") break;
    frame();
  }
  if (natural) expect(session.phase).not.toBe("fighting");
  if (session.phase !== "fighting") return;
  expect(state.dying).toBe(false);
  session.sim.forceClearWave();
  frame();
}

function shopAndForge({ shell, vm, frame }: Player): void {
  const spent = () => shell.session.run.goldSpentBySink;
  const { gear, enhance } = spent();
  for (let index = 0; index < 4 && spent().gear === gear; index += 1) {
    shell.dispatch({ type: "buyOffer", index });
  }
  shell.dispatch({ type: "enterForge" });
  frame();
  expect(vm().forge).not.toBeNull();
  if (spent().enhance === enhance) {
    shell.dispatch({ type: "enhanceSlot", slot: "weapon" });
  }
  shell.dispatch({ type: "enterShop" });
  frame();
}

function decide(player: Player, seen: string[]): void {
  const { shell, vm } = player;
  const view = vm();
  const { phase } = shell.session.run;
  seen.push(phase);
  const visits = seen.filter((earlier) => earlier === phase).length;
  if (view.event?.kind === "result") {
    shell.dispatch({ type: "continueEvent" });
  } else if (view.event) {
    const open = view.event.options.find((option) => option.blocked === null);
    shell.dispatch(
      open
        ? { type: "chooseEvent", optionIndex: open.index }
        : { type: "declineEvent" },
    );
  } else if (view.pathMap) {
    const branchIndex = visits % 2 === 0 ? 0 : 1;
    shell.dispatch({ type: "chooseRoute", branchIndex });
  } else if (view.rest) {
    const choice = REST_CHOICES[visits % REST_CHOICES.length]!;
    shell.dispatch({ type: "takeRest", choice });
  } else {
    if (view.shop) shopAndForge(player);
    spendSkillPoints(shell.session.run);
    shell.dispatch({ type: "nextWave" });
  }
}

function playToResults(player: Player, plan: Plan): string[] {
  const { shell, vm, frame } = player;
  const seen: string[] = [];
  for (let action = 0; action < MAX_ACTIONS; action += 1) {
    if (vm().screen === "results") return seen;
    expect(vm().error).toBeNull();
    if (shell.session.phase === "fighting") fightWave(player, plan);
    else decide(player, seen);
    frame();
  }
  throw new Error(`run stuck in ${shell.session.run.phase}`);
}

function freshState(sect: SectId, seed: number) {
  const session = new WaveSession();
  session.start(seed, sect);
  return {
    saved: session.run.checkpoint(),
    hero: session.sim.snapshot.hero,
    maxHp: session.run.maxHp,
  };
}

function startRun(player: Player, plan: Plan): void {
  const { shell, vm, state } = player;
  state.seed = plan.seed;
  state.dying = false;
  state.autopilot = createAutopilot("p50", plan.seed);
  if (vm().screen === "results") shell.dispatch({ type: "toTitle" });
  expect(vm().savedStage).toBeNull();
  shell.dispatch({ type: "newRun" });
  shell.dispatch({ type: "chooseSect", sectId: plan.sect });
  expect(vm().screen).toBe("run");
}

function expectCleanStart(player: Player, plan: Plan): void {
  const { shell } = player;
  const { run, sim } = shell.session;
  const fresh = freshState(plan.sect, plan.seed);
  expect(run.checkpoint()).toEqual(fresh.saved);
  expect(sim.snapshot.hero).toEqual(fresh.hero);
  expect(run.maxHp).toBe(fresh.maxHp);
  expect(run.wave).toBe(1);
  expect(run.waveResults).toEqual([]);
  expect(sim.snapshot.tick).toBe(0);
  for (const pool of POOLS) expect(sim.snapshot[pool].count).toBe(0);
}

function sceneSize({ engine }: Player): number {
  let objects = 0;
  engine.scene.traverse(() => {
    objects += 1;
  });
  return objects;
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("five back-to-back headless runs", () => {
  test("cover both schools cleanly without growing the render scene", () => {
    const errors = vi.spyOn(console, "error");
    const warnings = vi.spyOn(console, "warn");
    const player = createPlayer();
    const phases = new Set<string>();
    const sceneSizes: number[] = [];
    for (const [index, plan] of PLANS.entries()) {
      startRun(player, plan);
      expectCleanStart(player, plan);
      for (const phase of playToResults(player, plan)) phases.add(phase);

      const { run } = player.shell.session;
      const expected = plan.dieAtWave ?? TOTAL_WAVES;
      expect(run.phase).toBe(plan.dieAtWave ? "gameOver" : "victory");
      expect(run.waveResults).toHaveLength(expected);
      expect(run.waveResults.map((result) => result.wave)).toEqual(
        Array.from({ length: expected }, (_, wave) => wave + 1),
      );
      expect(player.store.load("runInProgress").status).toBe("empty");
      expect(player.store.load("history").data.runs).toHaveLength(index + 1);
      sceneSizes.push(sceneSize(player));
      if (!plan.dieAtWave) {
        expect(run.goldSpentBySink.gear).toBeGreaterThan(0);
        expect(run.goldSpentBySink.enhance).toBeGreaterThan(0);
      }
    }
    player.shell.dispose();

    expect([...phases].sort()).toEqual(
      expect.arrayContaining(["event", "pathMap", "rest", "shop"]),
    );
    expect(sceneSizes[4]).toBeLessThanOrEqual(Math.max(...sceneSizes.slice(0, 4)));
    expect(
      player.store.load("history").data.runs.map((entry) => entry.sectId),
    ).toEqual(PLANS.map((plan) => plan.sect).reverse());
    expect(errors).not.toHaveBeenCalled();
    expect(warnings).not.toHaveBeenCalled();
  }, 60_000);
});
