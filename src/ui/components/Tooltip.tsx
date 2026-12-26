import type { ComponentChildren } from "preact";
import { useEffect, useRef } from "preact/hooks";
import type { ItemDetailVm } from "../../view-models/inventoryVm.ts";
import { GearTile, RarityBadge, rarityStyle } from "./GearTile.tsx";
import { isCloseSwipe } from "./gestures.ts";
import { LegendaryBlock } from "./LegendaryBlock.tsx";

export interface ItemTooltipProps {
  readonly item: ItemDetailVm;
  readonly pinned: boolean;
  readonly onClose: () => void;
  readonly children?: ComponentChildren;
}

function useSwipeClose(onClose: () => void) {
  const origin = useRef<{ id: number; x: number; y: number } | null>(null);
  return {
    onPointerDown: (event: PointerEvent) => {
      if (event.pointerType === "mouse") return;
      origin.current = {
        id: event.pointerId,
        x: event.clientX,
        y: event.clientY,
      };
    },
    onPointerUp: (event: PointerEvent) => {
      const start = origin.current;
      origin.current = null;
      if (start?.id !== event.pointerId) return;
      if (isCloseSwipe(event.clientX - start.x, event.clientY - start.y)) {
        onClose();
      }
    },
    onPointerCancel: () => {
      origin.current = null;
    },
  };
}

function Stats({ item }: { item: ItemDetailVm }) {
  return (
    <ul class="tip-list">
      {item.stats.map((row) => (
        <li key={row.label}>
          <span>{row.label}</span>
          <span>{row.value}</span>
        </li>
      ))}
      {item.enhanceStats.map((row) => (
        <li key={`enhance-${row.label}`} class="tip-boost">
          <span>
            Cường hóa ô +{item.enhance} · {row.label}
          </span>
          <span>{row.value}</span>
        </li>
      ))}
      {item.reforge && <li>Tẩy luyện: {item.reforge}</li>}
      {item.passive && <li>Nội tại: {item.passive}</li>}
      <li class="tip-wrap">
        Ẩn: {item.hidden.text} — {item.hidden.status}
      </li>
      {item.resonance && <li class="tip-wrap">{item.resonance}</li>}
    </ul>
  );
}

function Sockets({ item }: { item: ItemDetailVm }) {
  return (
    <section>
      <h4>Ngọc khảm</h4>
      <ul class="tip-list">
        {item.sockets.length === 0 && <li>Không có lỗ khảm</li>}
        {item.sockets.map((gem, index) => (
          <li key={index}>{gem === null ? "◇ Lỗ trống" : `◆ ${gem}`}</li>
        ))}
        {item.socketLock && <li class="tip-muted">🔒 {item.socketLock}</li>}
      </ul>
    </section>
  );
}

function SetStatus({ set }: { set: NonNullable<ItemDetailVm["set"]> }) {
  return (
    <section>
      <h4>
        Bộ {set.name} ({set.count}/{set.total})
      </h4>
      <ul class="tip-list">
        {set.milestones.map((milestone) => (
          <li
            key={milestone.pieces}
            class={milestone.active ? "tip-active" : "tip-muted"}
          >
            {milestone.active ? "✓ Đang bật" : "○ Chưa bật"} {milestone.pieces}{" "}
            món: {milestone.text}
          </li>
        ))}
      </ul>
    </section>
  );
}

export function ItemTooltip({
  item,
  pinned,
  onClose,
  children,
}: ItemTooltipProps) {
  const swipe = useSwipeClose(onClose);
  const sheet = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (pinned) sheet.current?.focus({ preventScroll: true });
  }, [pinned, item.instanceId]);
  return (
    <div
      ref={sheet}
      class={`item-sheet rarity-${item.rarity.id}${pinned ? "" : " peek"}`}
      style={rarityStyle(item.rarity)}
      role="group"
      aria-label={`Chi tiết ${item.name}`}
      tabIndex={-1}
      {...swipe}
    >
      <header class="tip-head">
        <GearTile item={item} />
        <div class="tip-title">
          <h3>{item.name}</h3>
          <RarityBadge rarity={item.rarity} />
          <span class="tip-muted">
            {item.slotLabel} · Ô +{item.enhance}
            {item.equipped ? " · Đang mặc" : ""}
          </span>
        </div>
        <button
          type="button"
          class="tip-close"
          aria-label="Đóng chi tiết"
          onClick={onClose}
        >
          ✕
        </button>
      </header>
      {item.legendary && <LegendaryBlock block={item.legendary} />}
      {item.duplicate && <p class="tip-warning">⚠ {item.duplicate}</p>}
      <Stats item={item} />
      <Sockets item={item} />
      {item.set && <SetStatus set={item.set} />}
      <p class="tip-muted">Bán lại: {item.resale} vàng (40%)</p>
      {children}
    </div>
  );
}
