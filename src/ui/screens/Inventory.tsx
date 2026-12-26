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
  const side = useRef<HTMLDivElement>(null);
  const returningFocus = useRef(false);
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

  const open = (instanceId: number, element: HTMLElement) => {
    opener.current = element;
    setPinned(instanceId);
  };
  const peek = (instanceId: number | null, next?: EventTarget | null) => {
    if (instanceId === null && next instanceof Node) {
      if (side.current?.contains(next)) return;
    }
    if (instanceId !== null && returningFocus.current) return;
    setPeek(instanceId);
  };
  const pinPeeked = () => {
    if (pinnedId !== null || peekId === null) return;
    opener.current =
      root.current?.querySelector<HTMLElement>(`[data-instance="${peekId}"]`) ??
      null;
    setPinned(peekId);
  };
  const close = () => {
    const active = document.activeElement;
    const focusLost =
      active === null ||
      active === document.body ||
      (side.current?.contains(active) ?? false);
    setPinned(null);
    setPeek(null);
    if (pinnedId === null && !focusLost) return;
    const target = opener.current?.isConnected
      ? opener.current
      : root.current?.querySelector<HTMLElement>("[data-primary]");
    returningFocus.current = true;
    target?.focus();
    returningFocus.current = false;
  };
  const finish = (slot: GearSlot) => {
    setPinned(null);
    setPeek(null);
    setFocusSlot(slot);
  };
  useEffect(() => {
    const onEscape = (event: KeyboardEvent) => {
      if (event.code !== "Escape" || event.repeat) return;
      if (root.current?.closest("[inert]")) return;
      const sheet = side.current?.querySelector(".item-sheet");
      if (!sheet?.getClientRects().length) return;
      event.preventDefault();
      event.stopPropagation();
      close();
    };
    document.addEventListener("keydown", onEscape);
    return () => document.removeEventListener("keydown", onEscape);
  });
  if (!inventory) return null;

  const shown = findShown(inventory, pinnedId ?? peekId);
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
                pinnedId={pinnedId}
                onOpen={open}
                onPeek={peek}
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
          <div class="inv-side" ref={side} onFocusCapture={pinPeeked}>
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
          </div>
          <StatsPanel stats={inventory.stats} />
        </div>
      </div>
    </Screen>
  );
}
