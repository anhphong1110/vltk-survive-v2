import type { SectId } from "../../contracts/skills.ts";
import type { SettingsSave } from "../../contracts/storage.ts";
import type { ActionResult } from "../../rules/actions.ts";
import { SKILL_TREE_PHASES } from "../../rules/skillTreeActions.ts";
import { defaultSettings } from "../../save/codecs.ts";
import type { Run } from "../../sim/run.ts";
import type {
  AppAction,
  AppModelOptions,
  AppVm,
  FrameStats,
} from "./appTypes.ts";
import { GameSaves } from "./gameSaves.ts";
import { HudChangeDetector } from "../hud/hudChanges.ts";
import { createHudVm, updateHudVm } from "../hud/hudVm.ts";
import { writeWaveCue, type SubWaveAnnouncement } from "../hud/waveCueVm.ts";
import {
  applyIntermissionAction,
  type IntermissionAction,
} from "./intermissionCommands.ts";
import { inventoryVm, type InventoryVm } from "../inventory/inventoryVm.ts";
import {
  JourneyFlow,
  NO_JOURNEY,
  type JourneyAction,
} from "../journey/journeyFlow.ts";
import { skillTreeVm } from "../journey/skillTreeVm.ts";
import { menuVms, NO_MENU, type MenuVms } from "./menuVms.ts";
import { pauseVm, resultVm } from "../report/resultVm.ts";
import {
  flowAt,
  isFlowLive,
  nextFlow,
  type FlowEvent,
  type FlowState,
  type Overlay,
} from "./screenFlow.ts";
import { canPlaySect } from "./sectSelectVm.ts";
import {
  DEFAULT_FORGE_SELECTION,
  forgeVm,
  shopVm,
  type ForgeSelection,
} from "../shop/shopForgeVm.ts";
import { GearToasts } from "../hud/toastVm.ts";

export type {
  AppAction,
  AppModelOptions,
  AppVm,
  FrameStats,
  RunSessionPort,
} from "./appTypes.ts";


export class AppModel {
  flow: FlowState = flowAt("title");
  settings: SettingsSave;
  runSerial = 0;
  resuming = false;
  private menu: MenuVms = NO_MENU;
  private readonly saves: GameSaves;
  private readonly hud = createHudVm();
  private readonly hudChanges = new HudChangeDetector();
  private readonly toasts = new GearToasts();
  private readonly synced = { serial: 0, wave: 0, phase: "", pending: 0 };
  private forgeSelection = DEFAULT_FORGE_SELECTION;
  private readonly journey = new JourneyFlow();

  constructor(private readonly options: AppModelOptions) {
    this.saves = new GameSaves(options.store);
    this.settings = this.saves.loadSettings(options.touch);
  }

  get simulating(): boolean {
    return isFlowLive(this.flow) && this.options.session.phase === "fighting";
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
      case "openCredits":
      case "openCodex":
      case "openHistory":
      case "openInventory":
      case "toggleInventory":
      case "pause":
      case "togglePause":
        this.move({ type: action.type });
        break;
      case "back":
        this.goBack();
        break;
      case "equipGear":
        this.changeLoadout("inventory", (run) =>
          run.equipGear(action.instanceId),
        );
        break;
      case "unequipGear":
        this.changeLoadout("inventory", (run) => run.unequipGear(action.slot));
        break;
      case "openSkillTree":
        this.openSkillTree();
        break;
      case "investSkill":
        this.changeLoadout("skillTree", (run) =>
          run.investSkill(action.skillId, action.variantKey),
        );
        break;
      case "swapSkillSlot":
        this.changeLoadout("skillTree", (run) =>
          run.swapSkillSlot(action.reserveSkillId, action.equippedIndex),
        );
        break;
      case "sendToForge":
        this.sendToForge(action.instanceId);
        break;
      case "selectForge":
        this.selectForge(action.patch);
        break;
      case "nextWave":
        this.nextWave();
        break;
      case "retrySave":
        this.retrySave();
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
      case "chooseRoute":
      case "chooseEvent":
      case "declineEvent":
      case "continueEvent":
      case "takeRest":
        this.travel(action);
        break;
      case "changeSettings":
        this.changeSettings(action.patch);
        break;
      case "toggleMute":
        this.changeSettings({ muted: !this.settings.muted });
        break;
      case "resetAudio":
        this.resetAudio();
        break;
      default:
        this.command(action);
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
      synced.pending === run.hero.unspentSkillPoints
    ) {
      return false;
    }
    synced.serial = this.runSerial;
    synced.wave = run.wave;
    synced.phase = run.phase;
    synced.pending = run.hero.unspentSkillPoints;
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

  cueSubWave(
    announcement: SubWaveAnnouncement,
    screenAngle: number,
  ): void {
    writeWaveCue(
      this.hud.cue,
      this.options.session.run,
      announcement,
      screenAngle,
    );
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
    const { run } = this.options.session;
    const inRun = screen === "run";
    const journey = inRun ? this.journey.compose(run) : NO_JOURNEY;
    const camp = inRun && journey.event === null ? run.phase : null;
    return {
      screen,
      overlay,
      confirm,
      credits: this.flow.credits ?? false,
      touch: this.options.touch,
      savedStage: this.saves.savedStage,
      ...this.menu,
      hud: inRun ? this.hud : null,
      ...journey,
      shop: camp === "shop" ? shopVm(run.state()) : null,
      forge:
        camp === "forge" ? forgeVm(run.state(), this.forgeSelection) : null,
      pause: overlay !== null && !this.flow.direct ? pauseVm(run) : null,
      inventory: overlay === "inventory" ? this.composeInventory(run) : null,
      skillTree: overlay === "skillTree" ? skillTreeVm(run) : null,
      skillPoints: inRun ? run.hero.unspentSkillPoints : 0,
      toast: inRun ? this.toasts.current : null,
      result: screen === "results" ? resultVm(run) : null,
      settings: this.settings,
      resuming: this.resuming,
      error:
        this.saves.error ?? (screen === "title" ? this.saves.notice : null),
    };
  }

  private composeInventory(run: Run): InventoryVm {
    const { inventory, hero, wave, phase, journey, goldHeld } = run;
    return inventoryVm({
      inventory,
      hero,
      wave,
      phase,
      journey,
      gold: goldHeld,
    });
  }

  private openSkillTree(): void {
    const { run } = this.options.session;
    if (this.journey.showingResult) return;
    if (SKILL_TREE_PHASES.includes(run.phase)) {
      this.move({ type: "openSkillTree" });
    }
  }

  private changeLoadout(
    overlay: Overlay,
    change: (run: Run) => ActionResult,
  ): void {
    const { run } = this.options.session;
    if (this.flow.overlay !== overlay || this.flow.confirm !== null) return;
    if (!change(run).ok) return;
    this.selectForge({});
    this.persist(run);
  }

  private command(action: IntermissionAction): void {
    const { run } = this.options.session;
    if (!isFlowLive(this.flow) || !applyIntermissionAction(run, action)) return;
    this.selectForge({});
    this.persist(run);
  }

  private travel(action: JourneyAction): void {
    const { run } = this.options.session;
    if (!isFlowLive(this.flow) || !this.journey.apply(run, action)) return;
    this.selectForge({});
    if (!this.syncRun()) this.persist(run);
  }

  private selectForge(patch: Partial<ForgeSelection>): void {
    this.forgeSelection = {
      ...this.forgeSelection,
      socket: null,
      element: null,
      ...patch,
    };
  }

  private sendToForge(instanceId: number): void {
    const { run } = this.options.session;
    if (this.flow.overlay !== "inventory" || this.flow.confirm !== null) return;
    const item = run.inventory.gear.find((g) => g.instanceId === instanceId);
    if (!item) return;
    if (run.phase === "shop") run.enterForge();
    if (run.phase !== "forge") return;
    const equipped = run.inventory.equipped[item.slot] === instanceId;
    const tab = equipped ? this.forgeSelection.tab : "temper";
    this.selectForge({ tab, instanceId, slot: item.slot });
    this.move({ type: "goTo", screen: "run" });
    this.persist(run);
  }

  private nextWave(): void {
    const { session } = this.options;
    if (!isFlowLive(this.flow) || !session.run.canStartNextWave) return;
    session.startNextWave();
    this.syncRun();
  }

  private retrySave(): void {
    if (!isFlowLive(this.flow)) return;
    this.saves.forgetWrittenRun();
    this.persist(this.options.session.run);
  }

  private goBack(): void {
    if (isFlowLive(this.flow) && this.journeyChoicePending()) return;
    this.move({ type: "back" });
  }

  private journeyChoicePending(): boolean {
    const { phase } = this.options.session.run;
    return (
      this.journey.showingResult ||
      phase === "pathMap" ||
      phase === "event" ||
      phase === "rest"
    );
  }

  private move(event: FlowEvent): void {
    const previous = this.flow.screen;
    this.flow = nextFlow(this.flow, event);
    if (this.flow.screen !== previous) {
      this.menu = menuVms(this.flow.screen, this.saves);
    }
  }

  private persist(run: Run): void {
    if (this.options.session.sandboxMode) return;
    this.saves.recordBossKills(run);
    if (run.phase === "victory" || run.phase === "gameOver") {
      this.saves.clearRun();
      this.saves.recordRunComplete(run);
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
    this.forgeSelection = DEFAULT_FORGE_SELECTION;
    this.journey.reset();
    this.applyAutoAim();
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

  private resetAudio(): void {
    const { masterVolume, musicVolume, sfxVolume, muted } = defaultSettings();
    this.changeSettings({ masterVolume, musicVolume, sfxVolume, muted });
  }

  private changeSettings(patch: Partial<SettingsSave>): void {
    this.settings = { ...this.settings, ...patch };
    this.saves.saveSettings(this.settings);
    if (patch.autoAim !== undefined || patch.gamepadAutoAim !== undefined) {
      this.applyAutoAim();
    }
  }

  private applyAutoAim(): void {
    const { autoAim, gamepadAutoAim = true } = this.settings;
    this.options.applyAutoAim(autoAim, gamepadAutoAim);
  }
}
