import type { GearSlot } from "../contracts/gear.ts";
import type { RunState } from "../contracts/run.ts";
import type { SectId } from "../contracts/skills.ts";
import type { SettingsSave } from "../contracts/storage.ts";
import type { ActionResult } from "../rules/actions.ts";
import type { SaveStore } from "../save/store.ts";
import type { Run } from "../sim/run.ts";
import { GameSaves } from "./gameSaves.ts";
import { HudChangeDetector } from "./hudChanges.ts";
import { createHudVm, updateHudVm, type HudVm } from "./hudVm.ts";
import { inventoryVm, type InventoryVm } from "./inventoryVm.ts";
import { levelUpVm, type LevelUpVm } from "./levelUpVm.ts";
import { pauseVm, resultVm, type PauseVm, type ResultVm } from "./resultVm.ts";
import {
  flowAt,
  isFlowLive,
  nextFlow,
  type ConfirmKind,
  type FlowEvent,
  type FlowState,
  type Overlay,
  type Screen,
  type SessionPhase,
} from "./screenFlow.ts";
import {
  canPlaySect,
  sectSelectVm,
  type SectCardVm,
} from "./sectSelectVm.ts";
import { GearToasts, type GearToastVm } from "./toastVm.ts";

export interface RunSessionPort {
  readonly run: Run;
  readonly phase: SessionPhase;
  readonly sandboxMode: boolean;
  start(seed: number, sectId: SectId): void;
  resume(state: RunState): void;
  load(run: Run): void;
  chooseLevelUp(index: number): void;
}

export type AppAction =
  | { readonly type: "newRun" }
  | { readonly type: "continue" }
  | { readonly type: "openSettings" }
  | { readonly type: "openInventory" }
  | { readonly type: "toggleInventory" }
  | { readonly type: "equipGear"; readonly instanceId: number }
  | { readonly type: "unequipGear"; readonly slot: GearSlot }
  | { readonly type: "dismissToast"; readonly id: number }
  | { readonly type: "chooseSect"; readonly sectId: SectId }
  | { readonly type: "pause" }
  | { readonly type: "togglePause" }
  | { readonly type: "back" }
  | { readonly type: "restart" }
  | { readonly type: "toTitle" }
  | { readonly type: "confirm" }
  | { readonly type: "chooseLevelUp"; readonly index: number }
  | {
      readonly type: "changeSettings";
      readonly patch: Partial<SettingsSave>;
    };

export interface AppVm {
  readonly screen: Screen;
  readonly overlay: Overlay | null;
  readonly confirm: ConfirmKind | null;
  readonly touch: boolean;
  readonly savedStage: number | null;
  readonly sects: readonly SectCardVm[] | null;
  readonly hud: Readonly<HudVm> | null;
  readonly levelUp: LevelUpVm | null;
  readonly intermission: boolean;
  readonly pause: PauseVm | null;
  readonly inventory: InventoryVm | null;
  readonly toast: GearToastVm | null;
  readonly result: ResultVm | null;
  readonly settings: SettingsSave;
  readonly error: string | null;
}

export interface FrameStats {
  readonly autoAim: boolean;
  readonly fps: number;
  readonly drawCalls: number;
}

export interface AppModelOptions {
  readonly session: RunSessionPort;
  readonly store: SaveStore;
  readonly touch: boolean;
  readonly nextSeed: () => number;
  readonly applyAutoAim: (autoAim: boolean) => void;
}

export class AppModel {
  flow: FlowState = flowAt("title");
  settings: SettingsSave;
  runSerial = 0;
  private sects: readonly SectCardVm[] | null = null;
  private readonly saves: GameSaves;
  private readonly hud = createHudVm();
  private readonly hudChanges = new HudChangeDetector();
  private readonly toasts = new GearToasts();
  private readonly synced = { serial: 0, wave: 0, phase: "", pending: 0 };

  constructor(private readonly options: AppModelOptions) {
    this.saves = new GameSaves(options.store);
    this.settings = this.saves.loadSettings(options.touch);
  }

  get simulating(): boolean {
    const { phase } = this.options.session;
    return (
      isFlowLive(this.flow) &&
      (phase === "fighting" || phase === "intermission")
    );
  }

  dispatch(action: AppAction): void {
    switch (action.type) {
      case "newRun":
        this.newRun();
        break;
      case "continue":
        this.continueRun();
        break;
      case "chooseSect":
        this.chooseSect(action.sectId);
        break;
      case "openSettings":
      case "openInventory":
      case "toggleInventory":
      case "pause":
      case "togglePause":
      case "back":
        this.move({ type: action.type });
        break;
      case "equipGear":
        this.changeGear((run) => run.equipGear(action.instanceId));
        break;
      case "unequipGear":
        this.changeGear((run) => run.unequipGear(action.slot));
        break;
      case "dismissToast":
        this.toasts.dismiss(action.id);
        break;
      case "restart":
        this.restart();
        break;
      case "toTitle":
        this.toTitle();
        break;
      case "confirm":
        this.confirm();
        break;
      case "chooseLevelUp":
        this.chooseLevelUp(action.index);
        break;
      case "changeSettings":
        this.changeSettings(action.patch);
        break;
    }
  }

  syncRun(): boolean {
    if (this.flow.screen !== "run") return false;
    const { run } = this.options.session;
    const { synced } = this;
    if (
      synced.serial === this.runSerial &&
      synced.wave === run.wave &&
      synced.phase === run.phase &&
      synced.pending === run.pendingLevelUps
    ) {
      return false;
    }
    synced.serial = this.runSerial;
    synced.wave = run.wave;
    synced.phase = run.phase;
    synced.pending = run.pendingLevelUps;
    this.persist(run);
    if (run.phase === "victory" || run.phase === "gameOver") {
      this.move({ type: "goTo", screen: "results" });
    }
    return true;
  }

  loadRun(run: Run): void {
    this.options.session.load(run);
    this.enterRun();
  }

  resume(): void {
    if (this.flow.screen === "run") this.flow = flowAt("run");
    this.syncRun();
  }

  view(stats: FrameStats): AppVm {
    if (this.flow.screen === "run") {
      this.refreshHud(stats);
      this.toasts.observe(this.options.session.run);
    }
    return this.compose();
  }

  changedView(stats: FrameStats): AppVm | null {
    if (!this.simulating) return null;
    const toasted = this.toasts.observe(this.options.session.run);
    if (!this.refreshHud(stats) && !toasted) return null;
    return this.compose();
  }

  private refreshHud(stats: FrameStats): boolean {
    updateHudVm(this.hud, {
      run: this.options.session.run,
      ...stats,
      showPerf: this.settings.showPerf ?? false,
    });
    return this.hudChanges.changed(this.hud);
  }

  private compose(): AppVm {
    const { screen, overlay, confirm } = this.flow;
    const { run, phase } = this.options.session;
    const inRun = screen === "run";
    const offer = inRun && overlay === null ? run.levelUpOffer : null;
    return {
      screen,
      overlay,
      confirm,
      touch: this.options.touch,
      savedStage: this.saves.savedStage,
      sects: screen === "sectSelect" ? this.sects : null,
      hud: inRun ? this.hud : null,
      levelUp: offer
        ? levelUpVm(run.hero, offer.options, run.inventory)
        : null,
      intermission: inRun && phase === "intermission",
      pause: overlay !== null && !this.flow.direct ? pauseVm(run) : null,
      inventory: overlay === "inventory" ? this.composeInventory(run) : null,
      toast: inRun ? this.toasts.current : null,
      result: screen === "results" ? resultVm(run) : null,
      settings: this.settings,
      error:
        this.saves.error ?? (screen === "title" ? this.saves.notice : null),
    };
  }

  private composeInventory({ inventory, hero, wave, phase }: Run): InventoryVm {
    return inventoryVm({ inventory, hero, wave, phase });
  }

  private changeGear(change: (run: Run) => ActionResult): void {
    const { run } = this.options.session;
    if (this.flow.overlay !== "inventory" || this.flow.confirm !== null) return;
    if (change(run).ok) this.persist(run);
  }

  private move(event: FlowEvent): void {
    const previous = this.flow.screen;
    this.flow = nextFlow(this.flow, event);
    if (this.flow.screen === "sectSelect" && previous !== "sectSelect") {
      this.sects = sectSelectVm(this.saves.loadMeta());
    }
  }

  private persist(run: Run): void {
    if (this.options.session.sandboxMode) return;
    this.saves.recordBossKills(run);
    if (run.phase === "victory" || run.phase === "gameOver") {
      this.saves.clearRun();
    } else {
      this.saves.saveRun(run);
    }
  }

  private newRun(): void {
    if (this.flow.screen !== "title") return;
    this.move(
      this.saves.savedStage === null
        ? { type: "goTo", screen: "sectSelect" }
        : { type: "ask", confirm: "replaceRun" },
    );
  }

  private continueRun(): void {
    if (this.flow.screen !== "title") return;
    const state = this.saves.loadRun();
    if (state === null) return this.saves.clearRun();
    try {
      this.options.session.resume(state);
    } catch {
      this.saves.rejectRun();
      return;
    }
    this.enterRun();
  }

  private chooseSect(sectId: SectId): void {
    if (this.flow.screen !== "sectSelect") return;
    if (canPlaySect(sectId, this.saves.loadMeta())) this.startRun(sectId);
  }

  private startRun(sectId = this.options.session.run.hero.sectId): void {
    this.options.session.start(this.options.nextSeed(), sectId);
    this.enterRun();
  }

  private enterRun(): void {
    this.runSerial += 1;
    this.options.applyAutoAim(this.settings.autoAim);
    this.move({ type: "goTo", screen: "run" });
    this.syncRun();
  }

  private restart(): void {
    const { screen, overlay, confirm } = this.flow;
    if (confirm !== null || (screen !== "run" && screen !== "results")) return;
    if (overlay !== null && overlay !== "pause") return;
    const { sandboxMode } = this.options.session;
    if (sandboxMode && this.saves.savedStage !== null) {
      this.move({ type: "ask", confirm: "replaceRun" });
    } else if (screen === "results") {
      this.startRun();
    } else {
      this.move({ type: "ask", confirm: "restart" });
    }
  }

  private toTitle(): void {
    if (this.flow.screen === "results") {
      this.move({ type: "goTo", screen: "title" });
    } else if (this.flow.screen === "run") {
      this.move({ type: "ask", confirm: "abandon" });
    }
  }

  private confirm(): void {
    const { confirm } = this.flow;
    if (confirm === "replaceRun") {
      this.move({ type: "goTo", screen: "sectSelect" });
    } else if (confirm === "restart") {
      this.startRun();
    } else if (confirm === "abandon") {
      this.move({ type: "goTo", screen: "title" });
    }
  }

  private chooseLevelUp(index: number): void {
    const { session } = this.options;
    const offer = session.run.levelUpOffer;
    if (!isFlowLive(this.flow) || offer?.options[index] === undefined) return;
    session.chooseLevelUp(index);
    if (!this.syncRun()) this.persist(session.run);
  }

  private changeSettings(patch: Partial<SettingsSave>): void {
    this.settings = { ...this.settings, ...patch };
    this.saves.saveSettings(this.settings);
    if (patch.autoAim !== undefined) {
      this.options.applyAutoAim(patch.autoAim);
    }
  }
}
