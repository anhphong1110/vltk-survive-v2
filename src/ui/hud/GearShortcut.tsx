import type { LegendaryBadgeVm } from "../../view-models/hud/hudVm.ts";
import { BagIcon, RarityShapeIcon } from "../components/gearIcons.tsx";
import { keepFocus } from "./keepFocus.ts";

export function GearShortcut({
  legendaries,
  touch,
  onInventory,
}: {
  legendaries: readonly LegendaryBadgeVm[];
  touch: boolean;
  onInventory: () => void;
}) {
  return (
    <div class="hud-gear">
      <button
        type="button"
        class="hud-inventory"
        aria-label="Túi đồ"
        title={touch ? "Túi đồ" : "Túi đồ (I)"}
        onMouseDown={keepFocus}
        onClick={onInventory}
      >
        <BagIcon />
        {!touch && <kbd>I</kbd>}
      </button>
      <ul class="hud-legendaries" aria-label="Đồ truyền thuyết">
        {legendaries.map((badge) => (
          <li
            key={badge.effectId}
            class={badge.triggered ? "triggered" : undefined}
            title={`${badge.name}: ${badge.summary}`}
            aria-label={badge.name}
          >
            <RarityShapeIcon shape="seal" />
            <span aria-hidden="true">{badge.glyph}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
