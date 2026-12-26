import { SIM_TICK_HZ } from "../../contracts/constants.ts";
import { HEAL_AFTER_WAVE, type HeroState } from "../../contracts/hero.ts";
import { createRng, seedRngState, type RngState } from "../../contracts/rng.ts";
import type { SimInput } from "../../contracts/sim.ts";
import type { SimEvent } from "../../contracts/simEvents.ts";
import {
  createFixtureContent,
  createFixtureSetup,
  FIXTURE_HERO,
} from "../../sim/fixture.ts";
import { createSim, type WorldSim } from "../../sim/world.ts";
import type { SessionPhase } from "../../view-models/shellHudVm.ts";

export const SESSION_WAVE_COUNT = 3;
export const INTERMISSION_TICKS = 2 * SIM_TICK_HZ;

export type SimEventVisitor = (event: SimEvent) => void;

export class WaveSession {
  readonly content = createFixtureContent();
  sim!: WorldSim;
  phase: SessionPhase = "fighting";
  wave = 1;
  private waveEnemyCount = 0;
  private spawned = 0;
  private intermissionTicks = 0;
  private visitor: SimEventVisitor | null = null;

  constructor(private readonly seed = 1) {
    this.restart();
  }

  get enemiesRemaining(): number {
    const unspawned = Math.max(0, this.waveEnemyCount - this.spawned);
    return unspawned + this.sim.snapshot.enemies.count;
  }

  restart(): void {
    const rng = createRng(seedRngState(this.seed, "combat")).snapshot();
    this.startWave(1, rng, FIXTURE_HERO);
  }

  step(input: Readonly<SimInput>, visit: SimEventVisitor): void {
    if (this.phase === "intermission") {
      this.intermissionTicks -= 1;
      if (this.intermissionTicks <= 0) this.startNextWave();
      return;
    }
    if (this.phase !== "fighting") return;
    this.visitor = visit;
    this.sim.step(input);
    this.sim.drainEvents(this.observe);
    this.concludeWave();
  }

  private readonly observe = (event: SimEvent): void => {
    if (event.type === "enemySpawned") this.spawned += 1;
    this.visitor?.(event);
  };

  private concludeWave(): void {
    if (this.sim.status === "defeated") {
      this.phase = "defeat";
    } else if (this.sim.status === "cleared") {
      const last = this.wave >= SESSION_WAVE_COUNT;
      this.phase = last ? "victory" : "intermission";
      this.intermissionTicks = INTERMISSION_TICKS;
    }
  }

  private startNextWave(): void {
    const { hp, maxHp, level, xp } = this.sim.snapshot.hero;
    const healed = Math.min(maxHp, hp + maxHp * HEAL_AFTER_WAVE);
    this.startWave(this.wave + 1, this.sim.combatRng(), {
      ...FIXTURE_HERO,
      hp: healed,
      level,
      xp,
    });
  }

  private startWave(wave: number, rng: RngState, hero: HeroState): void {
    const setup = createFixtureSetup(wave, rng, hero);
    this.sim = createSim(setup, this.content);
    this.wave = wave;
    this.phase = "fighting";
    this.waveEnemyCount = setup.wave.enemyCount;
    this.spawned = 0;
  }
}
