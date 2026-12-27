import { useEffect } from "preact/hooks";
import type { GearToastVm } from "../../view-models/hud/toastVm.ts";
import { RarityBadge, rarityStyle } from "./GearTile.tsx";

export const TOAST_MS = 2600;

export function GearToast({
  toast,
  onDone,
}: {
  toast: GearToastVm;
  onDone: (id: number) => void;
}) {
  useEffect(() => {
    const timer = setTimeout(() => onDone(toast.id), TOAST_MS);
    return () => clearTimeout(timer);
  }, [toast.id]);
  return (
    <div
      key={toast.id}
      class={`gear-toast rarity-${toast.rarity.id}`}
      style={rarityStyle(toast.rarity)}
      role="status"
    >
      <RarityBadge rarity={toast.rarity} />
      <span>{toast.text}</span>
    </div>
  );
}
