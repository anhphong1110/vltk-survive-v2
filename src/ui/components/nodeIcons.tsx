import type { ComponentChildren } from "preact";
import type { NodeIconId } from "../../view-models/journey/pathMapVm.ts";

const EVENODD = "evenodd";

const NODE_SHAPES: Readonly<Record<NodeIconId, ComponentChildren>> = {
  gold: (
    <path fill-rule={EVENODD} d="M12 2a10 10 0 100 20 10 10 0 000-20zM9 9v6h6V9z" />
  ),
  forge: (
    <path d="M2 13h18c0 3-3 4-5 4v2h3v3H6v-3h3v-2c-3 0-6-2-7-4zM14 1l7 7-3 3-2.5-2.5L9 13l-2-2 6.5-4.5L11 4z" />
  ),
  gem: (
    <path
      fill-rule={EVENODD}
      d="M12 1l9 6v10l-9 6-9-6V7zM12 6.500l4.500 4v3l-4.500 4-4.500-4v-3z"
    />
  ),
  event: (
    <path
      fill-rule={EVENODD}
      d="M2 2h20v4h-2v12h2v4H2v-4h2V6H2zM8.500 10h2.3c0-1.500 2.400-1.500 2.400 0 0 1.200-2.3 1.500-2.3 3.800h2.2c0-1.500 2.400-1.800 2.400-3.800 0-4-7-4-7 0zM10.800 14.800v2.200h2.400v-2.200z"
    />
  ),
  rest: (
    <path d="M2 13h13v1h2a3.500 3.500 0 010 7h-3.500a7 6 0 01-11.500-4zM15 16v3h2a1.500 1.500 0 000-3zM5 11c-2-3 2-4 0-8h2.500c2 4-2 5 0 8zM10 11c-2-3 2-4 0-8h2.500c2 4-2 5 0 8zM17 2h2.500v3H23v2.500h-3.500V11H17V7.500h-3.500V5H17z" />
  ),
  swarm: (
    <>
      <circle cx="12" cy="6" r="4" />
      <circle cx="6" cy="17" r="4" />
      <circle cx="18" cy="17" r="4" />
    </>
  ),
  standard: <path d="M3 6h18v4H3zM3 14h18v4H3z" />,
  elite: <path d="M4 3l8 9 8-9v18H4z" />,
  boss: (
    <>
      <rect width="24" height="24" rx="5" style="fill: var(--panel)" />
      <path d="M3 6l5 5 4-8 4 8 5-5-2 14H5z" />
    </>
  ),
};

export function NodeIcon({ id }: { id: NodeIconId }) {
  return (
    <svg
      class={`icon node-icon node-${id}`}
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
    >
      {NODE_SHAPES[id]}
    </svg>
  );
}
