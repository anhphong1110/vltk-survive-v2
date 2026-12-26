import { render } from "preact";
import type { AppAction, AppVm } from "../../view-models/appModel.ts";
import { GearToast } from "../components/GearToast.tsx";
import { createLeaveAnimator } from "../components/leaveAnimator.ts";
import { createFocusKeeper } from "../components/Screen.tsx";
import { Hud } from "../hud/Hud.tsx";
import { ConfirmDialog } from "./ConfirmDialog.tsx";
import { InventoryScreen } from "./InventoryScreen.tsx";
import { LevelUpScreen } from "./LevelUpScreen.tsx";
import { PauseScreen } from "./PauseScreen.tsx";
import { ResultScreen } from "./ResultScreen.tsx";
import { SectSelectScreen } from "./SectSelectScreen.tsx";
import { SettingsScreen } from "./SettingsScreen.tsx";
import { TitleScreen } from "./TitleScreen.tsx";
import "../styles/theme.css";
import "./screens.css";

export interface AppActions {
  readonly dispatch: (action: AppAction) => void;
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
            vm.overlay !== null || vm.confirm !== null || vm.levelUp !== null
          }
          onPause={() => dispatch({ type: "pause" })}
          onToggleAutoAim={actions.toggleAutoAim}
          onDash={actions.dash}
          onBuff={actions.buff}
          onInventory={() => dispatch({ type: "openInventory" })}
        />
      )}
      {vm.intermission && vm.overlay === null && vm.hud && (
        <div class="banner" role="status">
          Đã dọn sạch ải {vm.hud.stage}!
          <button
            type="button"
            onClick={() => dispatch({ type: "openInventory" })}
          >
            Xem trang bị
          </button>
        </div>
      )}
      {vm.toast && (
        <GearToast
          toast={vm.toast}
          onDone={(id) => dispatch({ type: "dismissToast", id })}
        />
      )}
      <div inert={vm.confirm !== null}>
        <div inert={settingsOpen || inventoryOpen}>
          {(vm.screen === "title" || vm.screen === "settings") && (
            <TitleScreen {...props} />
          )}
          {vm.screen === "sectSelect" && <SectSelectScreen {...props} />}
          {vm.levelUp && <LevelUpScreen {...props} />}
          {vm.overlay !== null && <PauseScreen {...props} />}
          {vm.screen === "results" && <ResultScreen {...props} />}
        </div>
        {settingsOpen && <SettingsScreen {...props} />}
        {inventoryOpen && <InventoryScreen {...props} />}
      </div>
      {vm.confirm && <ConfirmDialog {...props} />}
    </>
  );
}

export function mountApp(parent: HTMLElement, actions: AppActions) {
  const container = document.createElement("div");
  container.className = "app-ui";
  const view = document.createElement("div");
  view.className = "app-view";
  container.append(view);
  parent.append(container);
  const keepFocus = createFocusKeeper(view);
  const animateLeaving = createLeaveAnimator(container, view);
  return {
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
      render(null, view);
      container.remove();
    },
  };
}
