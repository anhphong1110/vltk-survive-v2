import type { AppAction } from "../../view-models/appModel.ts";
import type { ForgeVm } from "../../view-models/shopForgeVm.ts";

export interface ForgeTabProps {
  readonly forge: ForgeVm;
  readonly dispatch: (action: AppAction) => void;
}
