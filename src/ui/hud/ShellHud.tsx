import { render } from "preact";
import type {
  SessionPhase,
  ShellHudState,
} from "../../view-models/shellHudVm.ts";
import "./shellHud.css";

export interface ShellHudActions {
  readonly touch: boolean;
  readonly onToggleAutoAim: () => void;
  readonly onPause: () => void;
  readonly onRestart: () => void;
  readonly onDash: () => void;
}

const BANNERS: Readonly<Record<SessionPhase, string | null>> = {
  fighting: null,
  intermission: "Đã dọn sạch màn!",
  victory: "Chiến thắng!",
  defeat: "Bại trận",
};

function keepFocus(event: Event): void {
  event.preventDefault();
}

function Stats({ state }: { state: Readonly<ShellHudState> }) {
  const hpPercent = state.maxHp > 0 ? (100 * state.hp) / state.maxHp : 0;
  return (
    <div class="hud-stats">
      <span>
        Màn {state.wave}/{state.waveCount}
      </span>
      <span class="hud-hp">
        <span class="hud-hp-fill" style={{ width: `${hpPercent}%` }} />
        <span class="hud-hp-text">
          Máu {state.hp}/{state.maxHp}
        </span>
      </span>
      <span>Quái còn {state.enemiesRemaining}</span>
      <span class="hud-perf">
        {state.fps} FPS · {state.drawCalls} draw
      </span>
    </div>
  );
}

function Buttons({
  state,
  actions,
}: {
  state: Readonly<ShellHudState>;
  actions: ShellHudActions;
}) {
  return (
    <div class="hud-buttons">
      <button
        type="button"
        aria-pressed={state.autoAim}
        onMouseDown={keepFocus}
        onClick={actions.onToggleAutoAim}
      >
        Tự ngắm: {state.autoAim ? "Bật" : "Tắt"}
      </button>
      <button type="button" onMouseDown={keepFocus} onClick={actions.onPause}>
        {state.paused ? "Tiếp tục" : "Tạm dừng"}
      </button>
      <button type="button" onMouseDown={keepFocus} onClick={actions.onRestart}>
        Chơi lại
      </button>
    </div>
  );
}

function ShellHudView({
  state,
  actions,
}: {
  state: Readonly<ShellHudState>;
  actions: ShellHudActions;
}) {
  const banner = state.paused ? "Tạm dừng" : BANNERS[state.phase];
  return (
    <>
      <div class="hud-top">
        <Stats state={state} />
        <Buttons state={state} actions={actions} />
      </div>
      {banner && (
        <div class="hud-banner" role="status">
          {banner}
        </div>
      )}
      {actions.touch ? (
        <button type="button" class="hud-dash" onPointerDown={actions.onDash}>
          Lướt
        </button>
      ) : (
        <div class="hud-help">
          WASD di chuyển · Chuột ngắm · Space lướt · Tab tự ngắm · Esc dừng · R
          chơi lại
        </div>
      )}
    </>
  );
}

export function mountShellHud(parent: HTMLElement, actions: ShellHudActions) {
  const container = document.createElement("div");
  container.className = "hud";
  parent.append(container);
  return {
    update(state: Readonly<ShellHudState>): void {
      render(<ShellHudView state={state} actions={actions} />, container);
    },
    dispose(): void {
      render(null, container);
      container.remove();
    },
  };
}
