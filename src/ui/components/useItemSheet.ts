import { useEffect, useRef, useState } from "preact/hooks";

export function useItemSheet() {
  const [pinnedId, setPinned] = useState<number | null>(null);
  const [peekId, setPeek] = useState<number | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const side = useRef<HTMLDivElement>(null);
  const opener = useRef<HTMLElement | null>(null);
  const returningFocus = useRef(false);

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
  const reset = () => {
    setPinned(null);
    setPeek(null);
  };
  const close = () => {
    const active = document.activeElement;
    const focusLost =
      active === null ||
      active === document.body ||
      (side.current?.contains(active) ?? false);
    reset();
    if (pinnedId === null && !focusLost) return;
    const target = opener.current?.isConnected
      ? opener.current
      : root.current?.querySelector<HTMLElement>("[data-primary]");
    returningFocus.current = true;
    target?.focus();
    returningFocus.current = false;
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

  return {
    root,
    side,
    pinnedId,
    shownId: pinnedId ?? peekId,
    open,
    peek,
    pinPeeked,
    close,
    reset,
  };
}
