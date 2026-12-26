import type { ComponentChildren } from "preact";
import type { ElementId } from "../../contracts/elements.ts";

function Icon({
  name,
  children,
}: {
  name: string;
  children: ComponentChildren;
}) {
  return (
    <svg
      class={`icon icon-${name}`}
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      focusable="false"
    >
      {children}
    </svg>
  );
}

const STROKE = {
  fill: "none",
  stroke: "currentColor",
  "stroke-width": 2.5,
} as const;

export function CoinIcon() {
  return (
    <Icon name="coin">
      <circle cx="12" cy="12" r="9" {...STROKE} />
      <path d="M9 9h6v6H9z" />
    </Icon>
  );
}

export function ShieldIcon() {
  return (
    <Icon name="shield">
      <path d="M12 2 21 5v6c0 6-4 9-9 11-5-2-9-5-9-11V5z" {...STROKE} />
      <path d="M7 15 16 6M9 18l9-9" {...STROKE} />
    </Icon>
  );
}

export function ScrollIcon() {
  return (
    <Icon name="scroll">
      <path d="M5 4h14v4h-2v12H7V8H5z" {...STROKE} />
      <path d="M10 10h4M10 14h4" {...STROKE} />
    </Icon>
  );
}

export function CrosshairIcon() {
  return (
    <Icon name="crosshair">
      <circle cx="12" cy="12" r="7" {...STROKE} />
      <path d="M12 1v7M12 16v7M1 12h7M16 12h7" {...STROKE} />
    </Icon>
  );
}

const ELEMENT_PATHS: Readonly<Record<ElementId, string>> = {
  kim: "M12 2l5 10-5 10-5-10zM12 8l-2 4 2 4 2-4z",
  moc: "M11 22v-9L5 9C3 5 8 2 10 6l2 4 2-4c2-4 8-2 5 3l-6 4v9z",
  thuy: "M12 2s8 9 8 13a8 7 0 01-16 0c0-4 8-13 8-13zm0 5s-5 6-5 8a5 4 0 0010 0c0-2-5-8-5-8zm-3 8q1.5-2 3 0t3 0v2q-1.5 2-3 0t-3 0z",
  hoa: "M12 2c2 5 4 6 5 4 3 4 4 7 3 10-1 4-4 6-8 6s-8-2-8-7c0-4 2-6 3-8 1 3 2 3 3 4-1-4 0-7 2-9z",
  tho: "M2 22v-4h4v-5h3V8l3-6 3 6v5h3v5h4v4zM12 6l-2 6 2 2-1 6 3-7-2-2z",
};

export function ElementMark({ element }: { element: ElementId }) {
  return (
    <Icon name="element">
      <path d={ELEMENT_PATHS[element]} fill-rule="evenodd" />
    </Icon>
  );
}
