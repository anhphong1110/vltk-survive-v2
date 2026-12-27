import type { ComponentChildren } from "preact";
import { useEffect, useRef } from "preact/hooks";
import { GEAR_SELL_RATE } from "../../contracts/economy.ts";
import {
  percentText,
  type ItemDetailVm,
} from "../../view-models/inventory/inventoryVm.ts";
import type { TemplateDetailVm } from "../../view-models/inventory/templateVm.ts";
import {
  GearTile,
  RarityBadge,
  rarityStyle,
  type TileItem,
} from "./GearTile.tsx";
import { closesSheet } from "./gestures.ts";
import { LegendaryBlock } from "./LegendaryBlock.tsx";

export interface ItemTooltipProps {
  readonly item: ItemDetailVm;
  readonly worn?: ItemDetailVm | null;
  readonly pinned: boolean;
  readonly modal: boolean;
  readonly onClose: () => void;
  readonly children?: ComponentChildren;
}

interface SwipeStart {
  readonly id: number;
  readonly x: number;
  readonly y: number;
  readonly fromHeader: boolean;
  readonly scrollTop: number;
}

function useSwipeClose(onClose: () => void) {
  const origin = useRef<SwipeStart | null>(null);
  return {
    onTouchStart: (event: TouchEvent) => {
      const touch = event.changedTouches[0]!;
      if (event.touches.length > 1) {
        origin.current = null;
        return;
      }
      origin.current = {
        id: touch.identifier,
        x: touch.clientX,
        y: touch.clientY,
        fromHeader: (event.target as Element).closest(".tip-head") !== null,
        scrollTop: (event.currentTarget as Element).scrollTop,
      };
    },
    onTouchEnd: (event: TouchEvent) => {
      const start = origin.current;
      const touch = Array.from(event.changedTouches).find(
        (entry) => entry.identifier === start?.id,
      );
      if (!start || !touch) return;
      origin.current = null;
      const dx = touch.clientX - start.x;
      const dy = touch.clientY - start.y;
      if (closesSheet(dx, dy, start.fromHeader, start.scrollTop)) onClose();
    },
    onTouchCancel: () => {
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

export function ItemFacts({ item }: { item: ItemDetailVm }) {
  return (
    <>
      {item.legendary && <LegendaryBlock block={item.legendary} />}
      {item.duplicate && <p class="tip-warning">⚠ {item.duplicate}</p>}
      <Stats item={item} />
      <Sockets item={item} />
      {item.set && <SetStatus set={item.set} />}
      <p class="tip-muted">
        Bán lại: {item.resale} vàng ({percentText(GEAR_SELL_RATE)})
      </p>
    </>
  );
}

function ItemTitle({ item }: { item: ItemDetailVm }) {
  return (
    <div class="tip-title">
      <h3>{item.name}</h3>
      <RarityBadge rarity={item.rarity} />
      <span class="tip-muted">
        <span class={`tip-element element-${item.element.id}`}>
          Hành {item.element.name}
        </span>{" "}
        · {item.slotLabel} · Ô +{item.enhance}
        {item.equipped ? " · Đang mặc" : ""}
      </span>
    </div>
  );
}

function CompareColumn({
  caption,
  item,
}: {
  caption: string;
  item: ItemDetailVm;
}) {
  return (
    <section class="tip-column" aria-label={caption}>
      <header class="tip-column-head">
        <h4>{caption}</h4>
        <div class="tip-column-item">
          <GearTile item={item} />
          <ItemTitle item={item} />
        </div>
      </header>
      <ItemFacts item={item} />
    </section>
  );
}

interface SheetShellProps {
  readonly item: TileItem &
    Pick<ItemDetailVm, "instanceId" | "name" | "rarity">;
  readonly title: ComponentChildren;
  readonly comparing?: boolean;
  readonly pinned: boolean;
  readonly modal: boolean;
  readonly onClose: () => void;
  readonly children: ComponentChildren;
}

function SheetShell({
  item,
  title,
  comparing = false,
  pinned,
  modal,
  onClose,
  children,
}: SheetShellProps) {
  const swipe = useSwipeClose(onClose);
  const sheet = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const node = sheet.current;
    if (pinned && !node?.contains(document.activeElement)) {
      node?.focus({ preventScroll: true });
    }
  }, [pinned, item.instanceId]);
  return (
    <div
      ref={sheet}
      class={`item-sheet rarity-${item.rarity.id}${comparing ? " comparing" : ""}${pinned ? "" : " peek"}`}
      style={rarityStyle(item.rarity)}
      role={modal ? "dialog" : "group"}
      aria-modal={modal ? true : undefined}
      aria-label={`Chi tiết ${item.name}`}
      tabIndex={-1}
      {...swipe}
    >
      <header class="tip-head">
        <GearTile item={item} />
        {title}
        <button
          type="button"
          class="tip-close"
          aria-label="Đóng chi tiết"
          onClick={onClose}
        >
          ✕
        </button>
      </header>
      {children}
    </div>
  );
}

export function ItemTooltip({
  item,
  worn = null,
  pinned,
  modal,
  onClose,
  children,
}: ItemTooltipProps) {
  return (
    <SheetShell
      item={item}
      title={<ItemTitle item={item} />}
      comparing={worn !== null}
      pinned={pinned}
      modal={modal}
      onClose={onClose}
    >
      {worn ? (
        <div class="tip-compare">
          <CompareColumn caption="Đang mặc" item={worn} />
          <CompareColumn caption="Đang xem" item={item} />
        </div>
      ) : (
        <ItemFacts item={item} />
      )}
      {children}
    </SheetShell>
  );
}

function TemplateFacts({ template }: { template: TemplateDetailVm }) {
  const { legendary, set } = template;
  return (
    <>
      {legendary && (
        <section>
          <h4>{legendary.name}</h4>
          <p>{legendary.mechanic}</p>
          <p class="tip-muted">{legendary.cooldown}</p>
        </section>
      )}
      <ul class="tip-list">
        {template.stats.map((row) => (
          <li key={row.label}>
            <span>{row.label}</span>
            <span>{row.value}</span>
          </li>
        ))}
        {template.passive && <li>Nội tại: {template.passive}</li>}
        <li class="tip-wrap">Ẩn: {template.hidden}</li>
      </ul>
      {set && (
        <section>
          <h4>Bộ {set.name}</h4>
          <ul class="tip-list">
            {set.milestones.map((text) => (
              <li key={text} class="tip-wrap">
                {text}
              </li>
            ))}
          </ul>
        </section>
      )}
      <p class="tip-muted">Bậc: {template.rarityRange}</p>
    </>
  );
}

export function TemplateTooltip({
  template,
  onClose,
}: {
  template: TemplateDetailVm;
  onClose: () => void;
}) {
  return (
    <SheetShell
      item={template}
      title={
        <div class="tip-title">
          <h3>{template.name}</h3>
          <RarityBadge rarity={template.rarity} />
          <span class="tip-muted">
            {template.label} · {template.slotLabel}
          </span>
        </div>
      }
      pinned
      modal
      onClose={onClose}
    >
      <TemplateFacts template={template} />
    </SheetShell>
  );
}
