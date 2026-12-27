import { useEffect, useMemo, useRef } from "preact/hooks";
import type { ItemTileVm } from "../../view-models/inventory/inventoryVm.ts";
import { GearTile, RarityBadge, type TileItem } from "./GearTile.tsx";
import { HoldPress } from "./gestures.ts";

export interface GearButtonProps {
  readonly item: TileItem & Pick<ItemTileVm, "instanceId" | "name">;
  readonly caption?: string;
  readonly selected?: boolean;
  readonly onOpen: (opener: HTMLElement) => void;
  readonly onPeek?: (peeking: boolean, next?: EventTarget | null) => void;
}

export function GearButton({
  item,
  caption,
  selected = false,
  onOpen,
  onPeek,
}: GearButtonProps) {
  const ref = useRef<HTMLButtonElement>(null);
  const open = useRef(onOpen);
  open.current = onOpen;
  const press = useMemo(
    () => new HoldPress(() => open.current(ref.current!)),
    [],
  );
  useEffect(() => () => press.cancel(), [press]);
  const label = [
    caption,
    item.name,
    item.rarity.label,
    item.element && `Hành ${item.element.name}`,
    item.enhance !== undefined && `+${item.enhance}`,
  ]
    .filter(Boolean)
    .join(", ");
  return (
    <button
      ref={ref}
      type="button"
      class={`gear-button${selected ? " selected" : ""}`}
      aria-label={label}
      aria-pressed={selected}
      data-instance={item.instanceId}
      onPointerDown={(event) => press.down(event.clientX, event.clientY)}
      onPointerMove={(event) => press.move(event.clientX, event.clientY)}
      onPointerUp={() => press.cancel()}
      onPointerCancel={() => press.cancel()}
      onPointerLeave={() => press.cancel()}
      onContextMenu={(event) => event.preventDefault()}
      onClick={(event) => {
        if (event.detail !== 0 && press.consumeClick()) return;
        onOpen(event.currentTarget);
      }}
      onMouseEnter={() => onPeek?.(true)}
      onMouseLeave={(event) => {
        if (document.activeElement !== event.currentTarget) onPeek?.(false);
      }}
      onFocus={() => onPeek?.(true)}
      onBlur={(event) => onPeek?.(false, event.relatedTarget)}
    >
      <GearTile item={item} />
      <RarityBadge rarity={item.rarity} />
    </button>
  );
}
