import type { HudVm } from "../../view-models/hud/hudVm.ts";
import { ActionBar, type ActionHandlers } from "./ActionBar.tsx";
import { TopBar } from "./TopBar.tsx";
import "./hud.css";

export interface HudProps extends ActionHandlers {
  readonly hud: Readonly<HudVm>;
  readonly touch: boolean;
  readonly blocked: boolean;
  readonly onPause: () => void;
  readonly onToggleAutoAim: () => void;
  readonly onInventory: () => void;
}

export function Hud(props: HudProps) {
  return (
    <div class="hud" inert={props.blocked}>
      <TopBar
        hud={props.hud}
        touch={props.touch}
        onPause={props.onPause}
        onToggleAutoAim={props.onToggleAutoAim}
        onInventory={props.onInventory}
      />
      <ActionBar
        hud={props.hud}
        touch={props.touch}
        onDash={props.onDash}
        onBuff={props.onBuff}
        onToggleAutoAim={props.onToggleAutoAim}
      />
    </div>
  );
}
