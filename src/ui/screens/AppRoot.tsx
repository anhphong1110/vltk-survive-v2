import "./screenStyles.ts";
import { render } from "preact";
import type { AppAction, AppVm } from "../../view-models/app/appModel.ts";
import { createFocusKeeper } from "../components/focusKeeper.ts";
import { GearToast } from "../components/GearToast.tsx";
import { createLeaveAnimator } from "../components/leaveAnimator.ts";
import { ResumeGraceOverlay } from "../components/ResumeGraceOverlay.tsx";
import { Hud } from "../hud/Hud.tsx";
import type { InputMode } from "../input/controls.ts";
import { ConfirmDialog } from "./ConfirmDialog.tsx";
import {
  CodexScreen,
  CreditsScreen,
  EventModal,
  ForgeScreen,
  HistoryScreen,
  InventoryScreen,
  PathMapScreen,
  RestModal,
  ResultScreen,
  schedulePreload,
  SettingsScreen,
  ShopScreen,
} from "./lazyScreens.ts";
import { LevelUpScreen } from "./LevelUpScreen.tsx";
import { PauseScreen } from "./PauseScreen.tsx";
import { SectSelectScreen } from "./SectSelectScreen.tsx";
import { TitleScreen } from "./TitleScreen.tsx";

const INPUT_MODES: readonly InputMode[] = ["gamepad", "keyboard", "touch"];

export interface AppActions {
  readonly dispatch: (action: AppAction) => void;
  readonly testSfx: () => void;
  readonly toggleAutoAim: () => void;
  readonly dash: () => void;
  readonly buff: (slot: 0 | 1) => void;
}

export function AppRoot({
  vm,
  actions,
}: {
  vm: Readonly<AppVm>;
  actions: AppActions;
}) {
  const { dispatch } = actions;
  const props = { vm, dispatch };
  const settingsOpen = vm.screen === "settings" || vm.overlay === "settings";
  const inventoryOpen = vm.overlay === "inventory";
  return (
    <>
      {vm.hud && (
        <Hud
          hud={vm.hud}
          touch={vm.touch}
          blocked={
            vm.overlay !== null ||
            vm.confirm !== null ||
            vm.levelUp !== null ||
            vm.shop !== null ||
            vm.forge !== null ||
            vm.pathMap !== null ||
            vm.event !== null ||
            vm.rest !== null
          }
          onPause={() => dispatch({ type: "pause" })}
          onToggleAutoAim={actions.toggleAutoAim}
          onDash={actions.dash}
          onBuff={actions.buff}
          onInventory={() => dispatch({ type: "openInventory" })}
        />
      )}
      {vm.toast && (
        <GearToast
          toast={vm.toast}
          onDone={(id) => dispatch({ type: "dismissToast", id })}
        />
      )}
      <div inert={vm.confirm !== null}>
        <div inert={settingsOpen || inventoryOpen || vm.credits}>
          {(vm.screen === "title" || vm.screen === "settings") && (
            <TitleScreen {...props} />
          )}
          {vm.screen === "sectSelect" && <SectSelectScreen {...props} />}
          {vm.levelUp && <LevelUpScreen {...props} />}
          <div inert={vm.overlay !== null}>
            {vm.pathMap && <PathMapScreen {...props} />}
            {vm.event && <EventModal {...props} />}
            {vm.rest && <RestModal {...props} />}
            {vm.shop && <ShopScreen {...props} />}
            {vm.forge && <ForgeScreen {...props} />}
          </div>
          {vm.overlay !== null && <PauseScreen {...props} />}
          {vm.screen === "results" && <ResultScreen {...props} />}
          {vm.codex && <CodexScreen {...props} />}
          {vm.history && <HistoryScreen {...props} />}
        </div>
        <div inert={vm.credits}>
          {settingsOpen && (
            <SettingsScreen {...props} onTestSfx={actions.testSfx} />
          )}
        </div>
        {inventoryOpen && <InventoryScreen {...props} />}
        {vm.credits && <CreditsScreen {...props} />}
      </div>
      {vm.confirm && <ConfirmDialog {...props} />}
      {vm.resuming && <ResumeGraceOverlay />}
    </>
  );
}

export function mountApp(
  parent: HTMLElement,
  actions: AppActions,
  inputMode: InputMode,
) {
  const container = document.createElement("div");
  container.className = "app-ui";
  const view = document.createElement("div");
  view.className = "app-view";
  container.append(view);
  parent.append(container);
  const keepFocus = createFocusKeeper(view);
  const animateLeaving = createLeaveAnimator(container, view);
  view.addEventListener("screenmount", () =>
    keepFocus(document.activeElement),
  );
  const setInputMode = (mode: InputMode): void => {
    for (const other of INPUT_MODES) {
      container.classList.toggle(`input-${other}`, other === mode);
    }
  };
  setInputMode(inputMode);
  const cancelPreload = schedulePreload();
  return {
    view,
    setInputMode,
    update(vm: Readonly<AppVm>): void {
      container.classList.toggle(
        "reduced-motion",
        vm.settings.reducedMotion ?? false,
      );
      const focused = document.activeElement;
      animateLeaving(() =>
        render(<AppRoot vm={vm} actions={actions} />, view),
      );
      keepFocus(focused);
    },
    dispose(): void {
      cancelPreload();
      render(null, view);
      container.remove();
    },
  };
}
