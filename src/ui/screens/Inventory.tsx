import { useEffect, useRef, useState } from "preact/hooks";
import type { GearSlot } from "../../contracts/gear.ts";
import type {
  BagEntryVm,
  InventoryVm,
  RingSlotVm,
} from "../../view-models/inventoryVm.ts";
import { moveArrowFocus } from "../components/arrowNav.ts";
import { GearButton } from "../components/GearButton.tsx";
import { Screen } from "../components/Screen.tsx";
import { ItemTooltip } from "../components/Tooltip.tsx";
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
  const [pinnedId, setPinned] = useState<number | null>(null);
  const [peekId, setPeek] = useState<number | null>(null);
  const [focusSlot, setFocusSlot] = useState<GearSlot | null>(null);
  const opener = useRef<HTMLElement | null>(null);
  const root = useRef<HTMLDivElement>(null);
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
  if (!inventory) return null;

  const shown = findShown(inventory, pinnedId ?? peekId);
  const item =
    shown?.kind === "slot" ? shown.slot.item : (shown?.entry.item ?? null);
  const open = (instanceId: number, element: HTMLElement) => {
    opener.current = element;
    setPinned(instanceId);
  };
  const close = () => {
    setPinned(null);
    setPeek(null);
    if (opener.current?.isConnected) opener.current.focus();
  };
  const finish = (slot: GearSlot) => {
    setPinned(null);
    setPeek(null);
    setFocusSlot(slot);
  };

  return (
    <Screen label="Túi đồ" variant="inventory">
      <div
        ref={root}
        onKeyDown={(event) => {
          if (event.code !== "Escape" || pinnedId === null) return;
          event.preventDefault();
          event.stopPropagation();
          close();
        }}
      >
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
                pinnedId={pinnedId}
                onOpen={open}
                onPeek={setPeek}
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
                      onPeek={(on) => setPeek(on ? bagItem.instanceId : null)}
                    />
                  ))}
                </div>
              )}
            </section>
          </div>
          <div class="inv-side">
            {item && shown && (
              <ItemTooltip
                key={item.instanceId}
                item={item}
                pinned={pinnedId !== null}
                onClose={close}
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
              </ItemTooltip>
            )}
            <StatsPanel stats={inventory.stats} />
          </div>
        </div>
      </div>
    </Screen>
  );
}
