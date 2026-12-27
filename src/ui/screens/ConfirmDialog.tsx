import { Screen } from "../components/Screen.tsx";
import type { ConfirmKind } from "../../view-models/app/screenFlow.ts";
import type { ScreenViewProps } from "./TitleScreen.tsx";

const MESSAGES: Readonly<Record<ConfirmKind, string>> = {
  replaceRun: "Ván đang lưu sẽ bị thay bằng ván mới. Tiếp tục?",
  restart: "Bắt đầu lại từ ải 1? Tiến độ ván này sẽ mất.",
  abandon:
    "Về Title? Tiến độ trong ải hiện tại sẽ mất, Tiếp tục sẽ chơi lại từ đầu ải.",
};

const ACTIONS: Readonly<Record<ConfirmKind, string>> = {
  replaceRun: "Thay ván",
  restart: "Chơi lại",
  abandon: "Về Title",
};

export function ConfirmDialog({ vm, dispatch }: ScreenViewProps) {
  if (!vm.confirm) return null;
  return (
    <Screen label="Xác nhận" variant="confirm">
      <p>{MESSAGES[vm.confirm]}</p>
      <div class="actions">
        <button
          type="button"
          data-primary
          onClick={() => dispatch({ type: "back" })}
        >
          Hủy
        </button>
        <button
          type="button"
          class="confirm-action"
          onClick={() => dispatch({ type: "confirm" })}
        >
          {ACTIONS[vm.confirm]}
        </button>
      </div>
    </Screen>
  );
}
