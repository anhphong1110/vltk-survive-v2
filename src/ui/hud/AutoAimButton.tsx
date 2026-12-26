import { CrosshairIcon } from "../components/icons.tsx";
import { pointerAction } from "./keepFocus.ts";

export function AutoAimButton({
  autoAim,
  onToggle,
}: {
  autoAim: boolean;
  onToggle: () => void;
}) {
  const label = `Tự ngắm: ${autoAim ? "Bật" : "Tắt"}`;
  return (
    <button
      type="button"
      class="hud-auto"
      aria-label={label}
      aria-pressed={autoAim}
      title={`${label} (T)`}
      {...pointerAction(onToggle)}
    >
      <CrosshairIcon />
      <span>{autoAim ? "Bật" : "Tắt"}</span>
    </button>
  );
}
