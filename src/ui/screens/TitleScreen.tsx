import { Screen } from "../components/Screen.tsx";
import type { AppAction, AppVm } from "../../view-models/app/appModel.ts";
import { MenuLinks } from "../report/MenuLinks.tsx";
import { TitleArt } from "./TitleArt.tsx";

export interface ScreenViewProps {
  readonly vm: Readonly<AppVm>;
  readonly dispatch: (action: AppAction) => void;
}

export function TitleScreen({ vm, dispatch }: ScreenViewProps) {
  const canContinue = vm.savedStage !== null;
  return (
    <Screen label="Màn hình chính" variant="title" noBack>
      <TitleArt />
      <div class="title-menu">
        <h1>
          Wuxia Man <small>Độc Hiệp</small>
        </h1>
        {canContinue && (
          <button
            type="button"
            data-primary
            onClick={() => dispatch({ type: "continue" })}
          >
            Tiếp tục · Ải {vm.savedStage}
          </button>
        )}
        <button
          type="button"
          data-primary={canContinue ? undefined : true}
          data-focus-key="newRun"
          onClick={() => dispatch({ type: "newRun" })}
        >
          Ván mới
        </button>
        <MenuLinks dispatch={dispatch} />
        <button
          type="button"
          data-focus-key="settings"
          onClick={() => dispatch({ type: "openSettings" })}
        >
          Cài đặt
        </button>
        <button
          type="button"
          data-focus-key="credits"
          onClick={() => dispatch({ type: "openCredits" })}
        >
          Ghi công
        </button>
        {vm.error && <p role="alert">{vm.error}</p>}
      </div>
    </Screen>
  );
}
