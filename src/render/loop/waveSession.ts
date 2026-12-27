import type { RunPhase, RunState } from "../../contracts/run.ts";
import type { SimInput } from "../../contracts/sim.ts";
import type { SimEvent } from "../../contracts/simEvents.ts";
import type { SectId } from "../../contracts/skills.ts";
import { Run } from "../../sim/run.ts";
import { createGameContent } from "../../sim/run/content.ts";
import { createRealGear } from "../../sim/run/realGear.ts";
import type { LoadoutProvider } from "../../sim/run/simulatedGear.ts";
import type { WorldSim } from "../../sim/world.ts";
import type { RunSessionPort } from "../../view-models/app/appModel.ts";
import type { SessionPhase } from "../../view-models/app/screenFlow.ts";

export type SimEventVisitor = (event: SimEvent) => void;

function sessionPhaseOf(phase: RunPhase): SessionPhase {
  if (phase === "victory") return "victory";
  if (phase === "gameOver") return "defeat";
  if (phase === "levelUp") return "levelUp";
  return phase === "combat" ? "fighting" : "intermission";
}

export class WaveSession implements RunSessionPort {
  readonly content = createGameContent();
  run!: Run;
  private readonly loadout: LoadoutProvider;
  private school: SectId = "huyenLoi";
  private spawned = 0;
  private visitor: SimEventVisitor | null = null;
  private sandboxed = false;

  constructor(
    private seed = 1,
    loadout?: LoadoutProvider,
  ) {
    this.loadout = loadout ?? createRealGear(this.content);
    this.restart();
  }

  get sim(): WorldSim {
    return this.run.sim;
  }

  get wave(): number {
    return this.run.wave;
  }

  get waveCount(): number {
    return this.run.waveCount;
  }

  get sectId(): SectId {
    return this.run.hero.sectId;
  }

  get phase(): SessionPhase {
    return sessionPhaseOf(this.run.phase);
  }

  get enemiesRemaining(): number {
    const { enemyCount } = this.run.waveSpec;
    const unspawned = Math.max(0, enemyCount - this.spawned);
    return unspawned + this.sim.snapshot.enemies.count;
  }

  get sandboxMode(): boolean {
    return this.sandboxed;
  }

  markSandbox(): void {
    this.sandboxed = true;
  }

  start(seed: number, sectId: SectId = this.school): void {
    this.seed = seed;
    this.school = sectId;
    this.restart();
  }

  restart(): void {
    this.boot();
  }

  resume(state: RunState): void {
    this.boot(state);
    this.seed = state.seed;
  }

  load(run: Run): void {
    this.begin(run);
    this.markSandbox();
  }

  clearWave(): void {
    if (this.phase !== "fighting") return;
    this.markSandbox();
    this.sim.forceClearWave();
    this.spawned = this.run.waveSpec.enemyCount;
  }

  chooseLevelUp(index: number): void {
    this.run.chooseLevelUp(index);
  }

  autoResolveLevelUps(): void {
    this.run.autoResolveLevelUps();
  }

  step(input: Readonly<SimInput>, visit: SimEventVisitor): void {
    if (this.phase !== "fighting") return;
    this.visitor = visit;
    this.run.step(input, this.observe);
  }

  startNextWave(): void {
    this.run.startNextWave();
    this.spawned = 0;
  }

  private boot(restore?: RunState): void {
    const { content, loadout } = this;
    const seed = restore?.seed ?? this.seed;
    const sectId = restore?.hero.sectId ?? this.school;
    this.begin(new Run({ seed, content, loadout, sectId, restore }));
    this.sandboxed = false;
  }

  private begin(run: Run): void {
    this.run = run;
    this.school = run.hero.sectId;
    this.spawned = 0;
  }

  private readonly observe = (event: SimEvent): void => {
    if (event.type === "enemySpawned") this.spawned += 1;
    this.visitor?.(event);
  };
}
