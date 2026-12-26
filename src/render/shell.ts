import type { SimInput } from "../contracts/sim.ts";
import type { SimEvent } from "../contracts/simEvents.ts";
import type { RenderSnapshot, WorldSnapshot } from "../contracts/snapshot.ts";
import { createIdleInput } from "../sim/fixture.ts";
import type { Run } from "../sim/run.ts";
import {
  createShellHudState,
  type ShellHudState,
} from "../view-models/shellHudVm.ts";
import type { RenderEngine } from "./engine.ts";
import { showCombatEffect } from "./loop/combatEffects.ts";
import { FixedStepClock } from "./loop/fixedStep.ts";
import { WaveSession } from "./loop/waveSession.ts";

export const HUD_INTERVAL_MS = 1000 / 12;

export interface ShellControls {
  readonly autoAim: boolean;
  sample(input: SimInput, heroX: number, heroZ: number): void;
  consumeActions(): void;
  dispose(): void;
}

export interface ShellHud {
  update(state: Readonly<ShellHudState>): void;
  dispose(): void;
}

export interface FrameScheduler {
  request(frame: (nowMs: number) => void): number;
  cancel(handle: number): void;
}

export interface FrameProbe {
  beforeStep(): void;
  beforeRender(snapshot: RenderSnapshot, nowMs: number): void;
}

export interface GameShellOptions {
  readonly engine: RenderEngine;
  readonly controls: ShellControls;
  readonly hud: ShellHud;
  readonly scheduler?: FrameScheduler;
}

const BROWSER_SCHEDULER: FrameScheduler = {
  request: (frame) => requestAnimationFrame(frame),
  cancel: (handle) => cancelAnimationFrame(handle),
};

export class GameShell {
  readonly session = new WaveSession();
  paused = false;
  probe: FrameProbe | null = null;
  private readonly clock = new FixedStepClock();
  private readonly input = createIdleInput();
  private readonly hudState = createShellHudState();
  private readonly frameSnapshot: {
    world: Readonly<WorldSnapshot>;
    interpolation: number;
  } = { world: this.session.sim.snapshot, interpolation: 0 };
  private readonly scheduler: FrameScheduler;
  private handle: number | null = null;
  private nowMs = 0;
  private lastHudMs = Number.NEGATIVE_INFINITY;

  constructor(private readonly options: GameShellOptions) {
    this.scheduler = options.scheduler ?? BROWSER_SCHEDULER;
  }

  start(): void {
    if (this.handle !== null) return;
    this.clock.reset();
    this.publishHud();
    this.handle = this.scheduler.request(this.frame);
  }

  togglePause(): void {
    const { phase } = this.session;
    if (phase === "victory" || phase === "defeat") return;
    this.paused = !this.paused;
    this.options.controls.consumeActions();
    this.publishHud();
  }

  restart(): void {
    this.session.restart();
    this.resume();
  }

  loadRun(run: Run): void {
    this.session.load(run);
    this.resume();
  }

  resume(): void {
    this.clock.reset();
    this.paused = false;
    this.options.controls.consumeActions();
    this.publishHud();
  }

  dispose(): void {
    if (this.handle !== null) this.scheduler.cancel(this.handle);
    this.handle = null;
    this.options.controls.dispose();
    this.options.hud.dispose();
    this.options.engine.dispose();
  }

  private readonly frame = (nowMs: number): void => {
    this.handle = this.scheduler.request(this.frame);
    this.nowMs = nowMs;
    if (this.paused) this.clock.hold(nowMs);
    else this.simulate(this.clock.advance(nowMs));
    this.draw();
    if (nowMs - this.lastHudMs >= HUD_INTERVAL_MS) this.publishHud();
  };

  private simulate(steps: number): void {
    const { controls } = this.options;
    for (let step = 0; step < steps; step += 1) {
      const { hero } = this.session.sim.snapshot;
      controls.sample(this.input, hero.x, hero.z);
      this.probe?.beforeStep();
      this.session.step(this.input, this.showEffect);
      controls.consumeActions();
    }
  }

  private readonly showEffect = (event: SimEvent): void => {
    showCombatEffect(
      this.options.engine,
      this.session.content.skills,
      this.session.sim.snapshot.hero,
      event,
      this.nowMs,
    );
  };

  private draw(): void {
    const { session, frameSnapshot } = this;
    frameSnapshot.world = session.sim.snapshot;
    frameSnapshot.interpolation =
      session.phase === "fighting" ? this.clock.alpha : 1;
    this.probe?.beforeRender(frameSnapshot, this.nowMs);
    this.options.engine.render(frameSnapshot, this.nowMs);
  }

  private publishHud(): void {
    const { session, hudState } = this;
    const { hero } = session.sim.snapshot;
    const perf = this.options.engine.perf.sample();
    this.lastHudMs = this.nowMs;
    hudState.wave = session.wave;
    hudState.waveCount = session.waveCount;
    hudState.phase = session.phase;
    hudState.paused = this.paused;
    hudState.autoAim = this.options.controls.autoAim;
    hudState.hp = Math.ceil(hero.hp);
    hudState.maxHp = Math.round(hero.maxHp);
    hudState.enemiesRemaining = session.enemiesRemaining;
    hudState.fps = Math.round(perf.averageFps);
    hudState.drawCalls = perf.drawCalls;
    this.options.hud.update(hudState);
  }
}
