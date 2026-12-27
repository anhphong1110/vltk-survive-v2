import type { ComponentChildren } from "preact";
import type { ItemDetailVm } from "../../view-models/inventory/inventoryVm.ts";
import { moveArrowFocus } from "../components/arrowNav.ts";
import { GearButton } from "../components/GearButton.tsx";
import { ItemTooltip } from "../components/Tooltip.tsx";
import { useItemSheet } from "../components/useItemSheet.ts";
import type { ForgeTabProps } from "./forgeProps.ts";

function ItemHead({
  item,
  onDetail,
}: {
  item: ItemDetailVm;
  onDetail: (opener: HTMLElement) => void;
}) {
  return (
    <>
      <div class="bench-head">
        <h2>{item.name}</h2>
        <button
          type="button"
          class="bench-detail"
          data-instance={item.instanceId}
          onClick={(event) => onDetail(event.currentTarget)}
        >
          Chi tiết
        </button>
      </div>
      <p class="tip-muted">
        {item.rarity.label} · Hành {item.element.name} · {item.slotLabel} +
        {item.enhance}
        {item.equipped ? " · Đang mặc" : " · Trong túi"}
      </p>
    </>
  );
}

export function ItemBench({
  forge,
  dispatch,
  children,
}: ForgeTabProps & { children: ComponentChildren }) {
  const sheet = useItemSheet();
  const { item } = forge;
  if (!item) return <p class="hint">Chưa có trang bị phù hợp.</p>;
  return (
    <div class="bench" ref={sheet.root}>
      <ul
        class="bench-picker"
        aria-label="Chọn món"
        onKeyDown={(event) => moveArrowFocus(event, ".gear-button")}
      >
        {forge.items.map((entry) => (
          <li key={entry.instanceId}>
            <GearButton
              item={entry}
              caption={entry.slotLabel}
              selected={entry.instanceId === item.instanceId}
              onOpen={() =>
                dispatch({
                  type: "selectForge",
                  patch: { instanceId: entry.instanceId, slot: entry.slot },
                })
              }
            />
            <span class="tip-muted">
              {entry.slotLabel}
              {entry.equipped ? " · mặc" : ""}
            </span>
          </li>
        ))}
      </ul>
      <div class="bench-result" ref={sheet.side}>
        <ItemHead
          item={item}
          onDetail={(opener) => sheet.open(item.instanceId, opener)}
        />
        {sheet.pinnedId === item.instanceId && (
          <ItemTooltip
            key={item.instanceId}
            item={item}
            pinned
            modal={sheet.modal}
            onClose={sheet.close}
          />
        )}
        {children}
      </div>
    </div>
  );
}
