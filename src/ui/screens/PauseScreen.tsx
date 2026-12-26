import { Screen } from "../components/Screen.tsx";
import type { ScreenViewProps } from "./TitleScreen.tsx";

export function PauseScreen({ vm, dispatch }: ScreenViewProps) {
  const pause = vm.pause;
  if (!pause) return null;
  return (
    <Screen label="Tạm dừng" variant="pause">
      <h1>Tạm dừng</h1>
      <p class="hint">
        Ải {pause.stage}/{pause.stageCount} · {pause.zone} · {pause.sectName}
      </p>
      <ul class="build-list">
        {pause.build.map((line) => (
          <li key={line.name}>
            <span>
              {line.name}
              {line.buff ? " (Buff)" : ""}
            </span>
            <span>Cấp {line.level}</span>
            <small class="build-detail">{line.detail}</small>
          </li>
        ))}
      </ul>
      <div class="actions column">
        <button
          type="button"
          data-primary
          onClick={() => dispatch({ type: "back" })}
        >
          Tiếp tục
        </button>
        <button
          type="button"
          onClick={() => dispatch({ type: "openInventory" })}
        >
          Túi đồ
        </button>
        <button type="button" onClick={() => dispatch({ type: "openSettings" })}>
          Cài đặt
        </button>
        <button type="button" onClick={() => dispatch({ type: "restart" })}>
          Chơi lại
        </button>
        <button type="button" onClick={() => dispatch({ type: "toTitle" })}>
          Về Title
        </button>
      </div>
      {vm.error && <p role="alert">{vm.error}</p>}
    </Screen>
  );
}
