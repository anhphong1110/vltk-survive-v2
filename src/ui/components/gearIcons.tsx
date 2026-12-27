import type { ComponentChildren } from "preact";
import type { GearSlot } from "../../contracts/gear.ts";
import type { RarityShape } from "../../view-models/inventory/inventoryVm.ts";

const SLOT_PATHS: Readonly<Record<GearSlot, string>> = {
  weapon: "M19 2h3v3L10 17l-3-3zM6 14l4 4-2 1-1-1-3 4-2-2 4-3-1-1z",
  robe: "M8 2l4 3 4-3 6 4-3 5-2-1v12H7V10l-2 1-3-5z",
  hat: "M12 3l10 12H2zM4 17h16v3H4z",
  boots: "M6 2h7v12l8 4v4H5z",
  charm:
    "M11 1h2v5h-2zM12 6a8 8 0 100 16 8 8 0 000-16zm0 5a3 3 0 110 6 3 3 0 010-6z",
};

const SHAPES: Readonly<Record<RarityShape, ComponentChildren>> = {
  dot: <circle cx="8" cy="8" r="5" />,
  twinDots: <path d="M4 3l3.5 5L4 13 .5 8zM12 3l3.5 5-3.5 5-3.5-5z" />,
  star: (
    <path d="M8 .5l2.2 5 5.3.5-4 3.6 1.2 5.4L8 12.2 3.3 15l1.2-5.4-4-3.6 5.3-.5z" />
  ),
  seal: (
    <path
      fill-rule="evenodd"
      d="M5 1h6l4 4v6l-4 4H5l-4-4V5zM8 4.5L4.5 8 8 11.5 11.5 8z"
    />
  ),
};

export function SlotIcon({ slot }: { slot: GearSlot }) {
  return (
    <svg class="icon icon-slot" viewBox="0 0 24 24" aria-hidden="true">
      <path d={SLOT_PATHS[slot]} fill="currentColor" fill-rule="evenodd" />
    </svg>
  );
}

export function RarityShapeIcon({ shape }: { shape: RarityShape }) {
  return (
    <svg
      class={`rarity-shape shape-${shape}`}
      viewBox="0 0 16 16"
      fill="currentColor"
      aria-hidden="true"
    >
      {SHAPES[shape]}
    </svg>
  );
}

export function LegendarySeal() {
  return (
    <span class="legend-seal" aria-hidden="true">
      <RarityShapeIcon shape="seal" />
    </span>
  );
}

export function BagIcon() {
  return (
    <svg class="icon icon-bag" viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="M9 3h6l-1 4c4 2 6 6 6 9 0 4-3 6-8 6s-8-2-8-6c0-3 2-7 6-9zm-1 5h8v2H8z"
        fill="currentColor"
      />
    </svg>
  );
}
