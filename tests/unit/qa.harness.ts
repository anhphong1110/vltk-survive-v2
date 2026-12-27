import type { RunPhase, RunState, SectId } from "../../src/contracts/index.ts";
import { createSaveStore, MemoryStorageAdapter } from "../../src/save/index.ts";
import { Run } from "../../src/sim/run.ts";
import { createGameContent } from "../../src/sim/run/content.ts";
import { createRealGear } from "../../src/sim/run/realGear.ts";
import { createAutopilot } from "../balance/autopilot.ts";

export const content = createGameContent();
const loadout = createRealGear(content);

export type Reload = (run: Run) => Run;

export function newRun(seed: number, sectId: SectId): Run {
  return new Run({ seed, sectId, content, loadout });
}

export function restoreRun(state: RunState): Run {
  return new Run({
    seed: state.seed,
    sectId: state.hero.sectId,
    content,
    loadout,
    restore: state,
  });
}

export function reloadThroughStorage(run: Run): Run {
  const storage = new MemoryStorageAdapter();
  const saved = createSaveStore(storage).save(
    "runInProgress",
    run.checkpoint(),
  );
  const loaded = createSaveStore(storage).load("runInProgress");
  if (!saved.ok || loaded.status !== "loaded") {
    throw new Error(`Run did not round-trip: ${loaded.status}`);
  }
  return restoreRun(loaded.data);
}

export function fight(run: Run, ticks: number): void {
  const autopilot = createAutopilot("p50", run.seed + run.wave);
  for (let tick = 0; tick < ticks; tick += 1) {
    run.autoResolveLevelUps();
    if (run.phase !== "combat") return;
    const { hero } = run.sim.snapshot;
    hero.hp = hero.maxHp;
    run.step(autopilot(run.sim.snapshot));
  }
}

export function clearWave(run: Run): void {
  const wave = run.wave;
  while (run.wave === wave && run.phase === "combat") {
    run.sim.forceClearWave();
    run.step(createAutopilot("p50", run.seed)(run.sim.snapshot));
    if (run.levelUpOffer?.resumePhase === "combat") run.autoResolveLevelUps();
  }
}

const SHOP_COMMANDS: readonly ((run: Run) => void)[] = [
  (run) => run.rerollShop(),
  (run) => run.buyShopOffer(0),
  (run) => run.buyShopOffer(1),
  (run) => run.buyPotion("lucDan"),
  (run) => {
    const item = run.inventory.gear.at(-1);
    if (item) run.equipGear(item.instanceId);
  },
  (run) => run.enterForge(),
  (run) => run.enhanceSlot("weapon"),
  (run) => {
    run.inventory.gear.some((item) => run.reforgeGear(item.instanceId).ok);
  },
  (run) => run.resolveReforge("offered"),
];

function chooseEvent(run: Run): void {
  const count = run.journey.eventOffer!.optionCount;
  for (let offset = 0; offset < count; offset += 1) {
    if (run.resolveEvent((run.wave + offset) % count).ok) return;
  }
  run.declineEvent();
}

export function decide(current: Run, ticks: number, reload?: Reload): Run {
  let run = reload ? reload(current) : current;
  switch (run.phase) {
    case "combat":
      if (reload) {
        fight(run, ticks / 2);
        run = reload(run);
      }
      fight(run, ticks);
      clearWave(run);
      return run;
    case "levelUp": {
      const { length } = run.levelUpOffer!.options;
      run.chooseLevelUp((run.wave + run.pendingLevelUps) % length);
      return run;
    }
    case "pathMap":
      run.chooseRoute((run.seed + run.wave) % 2 === 0 ? 0 : 1);
      return run;
    case "event":
      chooseEvent(run);
      return run;
    case "rest":
      if (!run.takeRest("recover").ok) run.takeRest("meditate");
      return run;
    case "shop":
    case "forge":
      for (const command of SHOP_COMMANDS) {
        if (reload) run = reload(run);
        command(run);
      }
      run.startNextWave();
      return run;
    default:
      throw new Error(`No decision left in ${run.phase}`);
  }
}

export interface PlayedRun {
  readonly run: Run;
  readonly phases: ReadonlySet<RunPhase>;
}

export function isOver(run: Run): boolean {
  return run.phase === "victory" || run.phase === "gameOver";
}

export function playRun(
  start: Run,
  ticks: number,
  reload?: Reload,
): PlayedRun {
  let run = start;
  const phases = new Set<RunPhase>();
  for (let decision = 0; decision < 400 && !isOver(run); decision += 1) {
    phases.add(run.phase);
    run = decide(run, ticks, reload);
  }
  phases.add(run.phase);
  return { run, phases };
}
