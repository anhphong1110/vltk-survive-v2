import type { AppAction } from "../../view-models/app/appModel.ts";

export function MenuLinks({
  dispatch,
  current,
}: {
  dispatch: (action: AppAction) => void;
  current?: "codex" | "history";
}) {
  return (
    <>
      {current !== "codex" && (
        <button
          type="button"
          data-focus-key="codex"
          onClick={() => dispatch({ type: "openCodex" })}
        >
          Bách khoa
        </button>
      )}
      {current !== "history" && (
        <button
          type="button"
          data-focus-key="history"
          onClick={() => dispatch({ type: "openHistory" })}
        >
          Lịch sử
        </button>
      )}
    </>
  );
}
