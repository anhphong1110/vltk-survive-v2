import { SIM_TICK_HZ } from "../../contracts/constants.ts";
import type { RunPhase } from "../../contracts/run.ts";
import type { SimInput } from "../../contracts/sim.ts";
import type { SimEvent } from "../../contracts/simEvents.ts";
import type { SectId } from "../../contracts/skills.ts";
import { Run } from "../../sim/run.ts";
import { createHuyenLoiContent } from "../../sim/run/content.ts";
import { createSimulatedGear } from "../../sim/run/simulatedGear.ts";
import type { WorldSim } from "../../sim/world.ts";
import type { SessionPhase } from "../../view-models/shellHudVm.ts";

export const INTERMISSION_TICKS = 2 * SIM_TICK_HZ;

export type SimEventVisitor = (event: SimEvent) => void;

function sessionPhaseOf(phase: RunPhase): SessionPhase {
  if (phase === "victory") return "victory";
  if (phase === "gameOver") return "defeat";
  return phase === "shop" ? "intermission" : "fighting";
}

export class WaveSession {
  readonly content = createHuyenLoiContent();
  private readonly loadout;
  private run!: Run;
  private spawned = 0;
  private intermissionTicks = 0;
  private visitor: SimEventVisitor | null = null;
  private sandboxed = false;

  constructor(private readonly seed = 1) {
    this.loadout = createSimulatedGear(this.content);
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

  restart(): void {
    const { seed, content, loadout } = this;
    this.begin(new Run({ seed, content, loadout }));
    this.sandboxed = false;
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

  step(input: Readonly<SimInput>, visit: SimEventVisitor): void {
    if (this.phase === "intermission") {
      this.intermissionTicks -= 1;
      if (this.intermissionTicks <= 0) this.startNextWave();
      return;
    }
    if (this.phase !== "fighting") return;
    this.visitor = visit;
    this.run.step(input, this.observe);
    this.run.autoResolveLevelUps();
    this.intermissionTicks = INTERMISSION_TICKS;
  }

  private begin(run: Run): void {
    this.run = run;
    this.spawned = 0;
  }

  private readonly observe = (event: SimEvent): void => {
    if (event.type === "enemySpawned") this.spawned += 1;
    this.visitor?.(event);
  };

  private startNextWave(): void {
    this.run.startNextWave();
    this.spawned = 0;
  }
}
