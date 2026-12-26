import { Screen } from "../components/Screen.tsx";
import type { ScreenViewProps } from "./TitleScreen.tsx";

export function InventoryScreen({ dispatch }: ScreenViewProps) {
  return (
    <Screen label="Túi đồ" variant="inventory">
      <h1>Túi đồ</h1>
      <p class="hint">Chưa có trang bị.</p>
      <div class="actions">
        <button
          type="button"
          data-primary
          onClick={() => dispatch({ type: "back" })}
        >
          Quay lại
        </button>
      </div>
    </Screen>
  );
}
