import { useEffect, useState } from "preact/hooks";
import type { GearSlot } from "../../contracts/gear.ts";
import type {
  BagEntryVm,
  InventoryVm,
  RingSlotVm,
} from "../../view-models/inventoryVm.ts";
import { moveArrowFocus } from "../components/arrowNav.ts";
import { GearButton } from "../components/GearButton.tsx";
import { PriceButton } from "../components/PriceButton.tsx";
import { Screen } from "../components/Screen.tsx";
import { ItemTooltip } from "../components/Tooltip.tsx";
import { useItemSheet } from "../components/useItemSheet.ts";
import { RingView } from "../inventory/RingView.tsx";
import { StatsPanel } from "../inventory/StatsPanel.tsx";
import { SwapPanel } from "../inventory/SwapPanel.tsx";
import type { ScreenViewProps } from "./TitleScreen.tsx";
import "../styles/inventory.css";

type Shown =
  | { readonly kind: "slot"; readonly slot: RingSlotVm }
  | { readonly kind: "bag"; readonly entry: BagEntryVm };

function findShown(inventory: InventoryVm, id: number | null): Shown | null {
  const slot = inventory.slots.find((entry) => entry.item?.instanceId === id);
  if (slot) return { kind: "slot", slot };
  const entry = inventory.bag.find((bag) => bag.item.instanceId === id);
  return entry ? { kind: "bag", entry } : null;
}

export function InventoryScreen({ vm, dispatch }: ScreenViewProps) {
  const inventory = vm.inventory;
  const sheet = useItemSheet();
  const { root, pinnedId, open, peek } = sheet;
  const [focusSlot, setFocusSlot] = useState<GearSlot | null>(null);
  useEffect(() => {
    if (focusSlot === null) return;
    const scope = root.current;
    (
      scope?.querySelector<HTMLElement>(
        `[data-slot="${focusSlot}"] .gear-button`,
      ) ?? scope?.querySelector<HTMLElement>("[data-primary]")
    )?.focus();
    setFocusSlot(null);
  }, [focusSlot]);

  const finish = (slot: GearSlot) => {
    sheet.reset();
    setFocusSlot(slot);
  };
  if (!inventory) return null;

  const shown = findShown(inventory, sheet.shownId);
  const item =
    shown?.kind === "slot" ? shown.slot.item : (shown?.entry.item ?? null);

  return (
    <Screen label="Túi đồ" variant="inventory">
      <div ref={root}>
        <header class="inv-head">
          <h1>Túi đồ</h1>
          <button
            type="button"
            data-primary
            onClick={() => dispatch({ type: "back" })}
          >
            Quay lại
          </button>
        </header>
        {inventory.lockReason && <p class="hint">{inventory.lockReason}</p>}
        <div class="inv-layout">
          <div class="inv-main">
            <section aria-label="Vòng Ngũ Hành">
              <h2>Vòng Ngũ Hành</h2>
              <RingView
                slots={inventory.slots}
                edges={inventory.edges}
                actions={{ pinnedId, onOpen: open, onPeek: peek }}
              />
              <p class="ring-summary">{inventory.ringSummary}</p>
            </section>
            <section aria-label="Hành trang">
              <h2>Hành trang ({inventory.bag.length})</h2>
              {inventory.bag.length === 0 ? (
                <p class="hint">Chưa có trang bị chưa mặc.</p>
              ) : (
                <div
                  class="bag-grid"
                  onKeyDown={(event) => moveArrowFocus(event, ".gear-button")}
                >
                  {inventory.bag.map(({ item: bagItem }) => (
                    <GearButton
                      key={bagItem.instanceId}
                      item={bagItem}
                      caption={bagItem.slotLabel}
                      selected={pinnedId === bagItem.instanceId}
                      onOpen={(element) => open(bagItem.instanceId, element)}
                      onPeek={(on, next) =>
                        peek(on ? bagItem.instanceId : null, next)
                      }
                    />
                  ))}
                </div>
              )}
            </section>
          </div>
          <div class="inv-side" ref={sheet.side} onFocusCapture={sheet.pinPeeked}>
            {!(item && shown) && (
              <p class="hint side-hint">
                Chọn hoặc rê vào một món để xem chi tiết.
              </p>
            )}
            {item && shown && (
              <ItemTooltip
                key={item.instanceId}
                item={item}
                pinned={pinnedId !== null}
                modal={sheet.modal}
                onClose={sheet.close}
              >
                {shown.kind === "bag" ? (
                  <>
                    {shown.entry.worn && (
                      <p class="tip-muted">
                        Đang mặc: {shown.entry.worn.name} (
                        {shown.entry.worn.rarity.label})
                      </p>
                    )}
                    <SwapPanel
                      swap={shown.entry.swap}
                      action="Trang bị"
                      blocked={shown.entry.equipBlocked}
                      onConfirm={() => {
                        dispatch({
                          type: "equipGear",
                          instanceId: item.instanceId,
                        });
                        finish(item.slot);
                      }}
                    />
                  </>
                ) : (
                  <SwapPanel
                    swap={shown.slot.unequip!}
                    action="Tháo"
                    blocked={shown.slot.unequipBlocked}
                    onConfirm={() => {
                      dispatch({ type: "unequipGear", slot: item.slot });
                      finish(item.slot);
                    }}
                  />
                )}
                <PriceButton
                  label="Đưa vào Forge"
                  blocked={inventory.forgeBlocked}
                  onClick={() =>
                    dispatch({
                      type: "sendToForge",
                      instanceId: item.instanceId,
                    })
                  }
                />
              </ItemTooltip>
            )}
          </div>
          <StatsPanel stats={inventory.stats} />
        </div>
      </div>
    </Screen>
  );
}
