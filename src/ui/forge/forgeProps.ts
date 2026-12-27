import type { AppAction } from "../../view-models/app/appModel.ts";
import type { ForgeVm } from "../../view-models/shop/shopForgeVm.ts";

export interface ForgeTabProps {
  readonly forge: ForgeVm;
  readonly dispatch: (action: AppAction) => void;
}
