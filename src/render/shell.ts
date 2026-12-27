import { AudioDirector } from "../audio/director.ts";
import type { AudioPort } from "../audio/types.ts";
import type { SimInput } from "../contracts/sim.ts";
import type { SimEvent } from "../contracts/simEvents.ts";
import type { RenderSnapshot, WorldSnapshot } from "../contracts/snapshot.ts";
import type { SaveStore } from "../save/store.ts";
import { createIdleInput } from "../sim/fixture.ts";
import type { Run } from "../sim/run.ts";
import {
  AppModel,
  type AppAction,
  type AppVm,
  type FrameStats,
} from "../view-models/appModel.ts";
import { HUD_INTERVAL_MS } from "../view-models/hudVm.ts";
import type { RenderEngine } from "./engine.ts";
import { showCombatEffect } from "./loop/combatEffects.ts";
import { FixedStepClock } from "./loop/fixedStep.ts";
import { WaveSession } from "./loop/waveSession.ts";

export interface ShellControls {
  autoAim: boolean;
  sample(input: SimInput, heroX: number, heroZ: number): void;
  consumeActions(): void;
  setActive(active: boolean): void;
  dispose(): void;
}

export interface ShellUi {
  update(vm: Readonly<AppVm>): void;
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
  readonly ui: ShellUi;
  readonly store: SaveStore;
  readonly touch: boolean;
  readonly nextSeed?: () => number;
  readonly scheduler?: FrameScheduler;
  readonly audio?: AudioPort;
}

const BROWSER_SCHEDULER: FrameScheduler = {
  request: (frame) => requestAnimationFrame(frame),
  cancel: (handle) => cancelAnimationFrame(handle),
};

export class GameShell {
  readonly session = new WaveSession();
  readonly model: AppModel;
  probe: FrameProbe | null = null;
  private readonly clock = new FixedStepClock();
  private readonly input = createIdleInput();
  private readonly frameSnapshot: {
    world: Readonly<WorldSnapshot>;
    interpolation: number;
  } = { world: this.session.sim.snapshot, interpolation: 0 };
  private readonly scheduler: FrameScheduler;
  private readonly director: AudioDirector | null;
  private handle: number | null = null;
  private nowMs = 0;
  private lastHudMs = Number.NEGATIVE_INFINITY;

  constructor(private readonly options: GameShellOptions) {
    this.scheduler = options.scheduler ?? BROWSER_SCHEDULER;
    this.director = options.audio ? new AudioDirector(options.audio) : null;
    this.model = new AppModel({
      session: this.session,
      store: options.store,
      touch: options.touch,
      nextSeed: options.nextSeed ?? (() => 1),
      applyAutoAim: (autoAim) => {
        options.controls.autoAim = autoAim;
      },
    });
  }

  start(): void {
    if (this.handle !== null) return;
    this.clock.reset();
    this.syncInput();
    this.publish();
    this.handle = this.scheduler.request(this.frame);
  }

  dispatch(action: AppAction): void {
    const serial = this.model.runSerial;
    this.model.dispatch(action);
    this.director?.acted(action.type, this.session.run);
    if (this.model.runSerial !== serial) {
      this.clock.reset();
      this.options.controls.consumeActions();
    }
    this.syncInput();
    this.publish();
  }

  get paused(): boolean {
    return this.model.flow.overlay !== null;
  }

  togglePause(): void {
    this.dispatch({ type: "togglePause" });
  }

  loadRun(run: Run): void {
    this.model.loadRun(run);
    this.resume();
  }

  resume(): void {
    this.model.resume();
    this.clock.reset();
    this.options.controls.consumeActions();
    this.syncInput();
    this.publish();
  }

  refresh(): void {
    this.publish();
  }

  dispose(): void {
    if (this.handle !== null) this.scheduler.cancel(this.handle);
    this.handle = null;
    this.options.controls.dispose();
    this.options.ui.dispose();
    this.options.engine.dispose();
    this.options.audio?.dispose();
  }

  private readonly frame = (nowMs: number): void => {
    this.handle = this.scheduler.request(this.frame);
    this.nowMs = nowMs;
    if (this.model.simulating) this.simulate(this.clock.advance(nowMs));
    else this.clock.hold(nowMs);
    this.draw();
    this.observeAudio();
    if (this.model.simulating && nowMs - this.lastHudMs >= HUD_INTERVAL_MS) {
      this.publishChanges();
    }
  };

  private simulate(steps: number): void {
    const { controls } = this.options;
    for (let step = 0; step < steps && this.model.simulating; step += 1) {
      const { hero } = this.session.sim.snapshot;
      controls.sample(this.input, hero.x, hero.z);
      this.probe?.beforeStep();
      this.session.step(this.input, this.showEffect);
      controls.consumeActions();
      if (this.model.syncRun()) {
        this.syncInput();
        this.publish();
      }
    }
  }

  private syncInput(): void {
    this.options.controls.setActive(this.model.simulating);
  }

  private observeAudio(): void {
    this.director?.observe(this.model, this.session.run);
  }

  private readonly showEffect = (event: SimEvent): void => {
    this.director?.event(event, this.session.run);
    showCombatEffect(
      this.options.engine,
      this.session.sim.snapshot,
      this.session.run.hero,
      event,
      this.nowMs,
      this.model.settings.graphicsQuality,
    );
  };

  private draw(): void {
    const { session, frameSnapshot } = this;
    frameSnapshot.world = session.sim.snapshot;
    frameSnapshot.interpolation =
      session.phase === "fighting" ? this.clock.alpha : 1;
    this.options.engine.applyMotionSettings(this.model.settings);
    this.probe?.beforeRender(frameSnapshot, this.nowMs);
    this.options.engine.render(frameSnapshot, this.nowMs);
  }

  private publish(): void {
    this.observeAudio();
    this.options.ui.update(this.model.view(this.frameStats()));
  }

  private publishChanges(): void {
    const vm = this.model.changedView(this.frameStats());
    if (vm !== null) this.options.ui.update(vm);
  }

  private frameStats(): FrameStats {
    const perf = this.options.engine.perf.sample();
    this.lastHudMs = this.nowMs;
    return {
      autoAim: this.options.controls.autoAim,
      fps: Math.round(perf.averageFps),
      drawCalls: perf.drawCalls,
    };
  }
}
