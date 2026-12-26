import type { GearSlot } from "../../contracts/gear.ts";
import type { RingEdgeVm, RingSlotVm } from "../../view-models/inventoryVm.ts";
import { moveArrowFocus } from "../components/arrowNav.ts";
import { GearButton } from "../components/GearButton.tsx";
import { EmptyTile } from "../components/GearTile.tsx";

const RING_RADIUS = 36;

function ringPoint(index: number) {
  const angle = ((-90 + index * 72) * Math.PI) / 180;
  return {
    x: 50 + RING_RADIUS * Math.cos(angle),
    y: 50 + RING_RADIUS * Math.sin(angle),
  };
}

function RingEdges({
  slots,
  edges,
}: {
  slots: readonly RingSlotVm[];
  edges: readonly RingEdgeVm[];
}) {
  const points = new Map<GearSlot, { x: number; y: number }>(
    slots.map((slot, index) => [slot.slot, ringPoint(index)]),
  );
  return (
    <svg class="ring-edges" viewBox="0 0 100 100" aria-hidden="true">
      {edges.map((edge) => {
        const from = points.get(edge.from)!;
        const to = points.get(edge.to)!;
        const midX = (from.x + to.x) / 2;
        const midY = (from.y + to.y) / 2;
        const turn = (Math.atan2(to.y - from.y, to.x - from.x) * 180) / Math.PI;
        return (
          <g key={edge.to} class={`ring-edge ${edge.state}`}>
            <line x1={from.x} y1={from.y} x2={to.x} y2={to.y} />
            <path
              d="M-2.5-2.5L2.5 0-2.5 2.5z"
              transform={`translate(${midX} ${midY}) rotate(${turn})`}
            />
          </g>
        );
      })}
    </svg>
  );
}

export function RingView({
  slots,
  edges,
  pinnedId,
  onOpen,
  onPeek,
}: {
  slots: readonly RingSlotVm[];
  edges: readonly RingEdgeVm[];
  pinnedId: number | null;
  onOpen: (instanceId: number, opener: HTMLElement) => void;
  onPeek: (instanceId: number | null, next?: EventTarget | null) => void;
}) {
  return (
    <>
      <div
        class="ring"
        onKeyDown={(event) => moveArrowFocus(event, ".gear-button")}
      >
        <RingEdges slots={slots} edges={edges} />
        {slots.map((slot, index) => {
          const { x, y } = ringPoint(index);
          const item = slot.item;
          return (
            <div
              key={slot.slot}
              class="ring-slot"
              data-slot={slot.slot}
              style={{ left: `${x}%`, top: `${y}%` }}
            >
              <span class="slot-name">
                {slot.slotLabel}
                {slot.resonant && <b class="slot-resonant"> ✦+8</b>}
              </span>
              {item ? (
                <GearButton
                  item={item}
                  caption={slot.slotLabel}
                  selected={pinnedId === item.instanceId}
                  onOpen={(opener) => onOpen(item.instanceId, opener)}
                  onPeek={(on, next) =>
                    onPeek(on ? item.instanceId : null, next)
                  }
                />
              ) : (
                <div
                  class="gear-empty"
                  role="img"
                  aria-label={`${slot.slotLabel}: trống, +${slot.enhance}`}
                >
                  <EmptyTile slot={slot.slot} enhance={slot.enhance} />
                  <span class="tip-muted">Trống</span>
                </div>
              )}
            </div>
          );
        })}
      </div>
      <ul class="edge-list" aria-label="Liên kết tương sinh">
        {edges.map((edge) => (
          <li key={edge.to} class={edge.state}>
            <span aria-hidden="true">
              {edge.state === "open"
                ? "●"
                : edge.state === "locked"
                  ? "✕"
                  : "○"}
            </span>{" "}
            {edge.label}
          </li>
        ))}
      </ul>
    </>
  );
}
