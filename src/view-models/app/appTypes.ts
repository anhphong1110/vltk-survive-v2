import type { GearSlot } from "../../contracts/gear.ts";
import type { RunState } from "../../contracts/run.ts";
import type {
  SectId,
  SkillId,
  SkillVariantKey,
} from "../../contracts/skills.ts";
import type { SettingsSave } from "../../contracts/storage.ts";
import type { SaveStore } from "../../save/store.ts";
import type { Run } from "../../sim/run.ts";
import type { HudVm } from "../hud/hudVm.ts";
import type { IntermissionAction } from "./intermissionCommands.ts";
import type { InventoryVm } from "../inventory/inventoryVm.ts";
import type { JourneyAction, JourneyVm } from "../journey/journeyFlow.ts";
import type { SkillTreeVm } from "../journey/skillTreeVm.ts";
import type { MenuVms } from "./menuVms.ts";
import type { PauseVm, ResultVm } from "../report/resultVm.ts";
import type {
  ConfirmKind,
  Overlay,
  Screen,
  SessionPhase,
} from "./screenFlow.ts";
import type { ForgeSelection, ForgeVm, ShopVm } from "../shop/shopForgeVm.ts";
import type { GearToastVm } from "../hud/toastVm.ts";

export interface RunSessionPort {
  readonly run: Run;
  readonly phase: SessionPhase;
  readonly sandboxMode: boolean;
  start(seed: number, sectId?: SectId): void;
  resume(state: RunState): void;
  load(run: Run): void;
  startNextWave(): void;
}

export type AppAction =
  | IntermissionAction
  | { readonly type: "newRun" }
  | { readonly type: "continue" }
  | { readonly type: "openSettings" }
  | { readonly type: "openCredits" }
  | { readonly type: "toggleMute" }
  | { readonly type: "resetAudio" }
  | { readonly type: "openCodex" }
  | { readonly type: "openHistory" }
  | { readonly type: "openInventory" }
  | { readonly type: "toggleInventory" }
  | { readonly type: "openSkillTree" }
  | {
      readonly type: "investSkill";
      readonly skillId: SkillId;
      readonly variantKey?: SkillVariantKey;
    }
  | {
      readonly type: "swapSkillSlot";
      readonly reserveSkillId: SkillId;
      readonly equippedIndex: number;
    }
  | { readonly type: "equipGear"; readonly instanceId: number }
  | { readonly type: "unequipGear"; readonly slot: GearSlot }
  | { readonly type: "sendToForge"; readonly instanceId: number }
  | {
      readonly type: "selectForge";
      readonly patch: Partial<ForgeSelection>;
    }
  | { readonly type: "nextWave" }
  | { readonly type: "retrySave" }
  | { readonly type: "dismissToast"; readonly id: number }
  | { readonly type: "chooseSect"; readonly sectId: SectId }
  | { readonly type: "pause" }
  | { readonly type: "togglePause" }
  | { readonly type: "back" }
  | { readonly type: "restart" }
  | { readonly type: "toTitle" }
  | { readonly type: "confirm" }
  | JourneyAction
  | {
      readonly type: "changeSettings";
      readonly patch: Partial<SettingsSave>;
    };

export interface AppVm extends JourneyVm, MenuVms {
  readonly screen: Screen;
  readonly overlay: Overlay | null;
  readonly confirm: ConfirmKind | null;
  readonly credits: boolean;
  readonly touch: boolean;
  readonly savedStage: number | null;
  readonly hud: Readonly<HudVm> | null;
  readonly shop: ShopVm | null;
  readonly forge: ForgeVm | null;
  readonly pause: PauseVm | null;
  readonly inventory: InventoryVm | null;
  readonly skillTree: SkillTreeVm | null;
  readonly skillPoints: number;
  readonly toast: GearToastVm | null;
  readonly result: ResultVm | null;
  readonly settings: SettingsSave;
  readonly resuming: boolean;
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
  readonly applyAutoAim: (autoAim: boolean, gamepadAutoAim: boolean) => void;
}
