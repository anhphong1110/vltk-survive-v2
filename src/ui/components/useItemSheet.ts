import { useEffect, useRef, useState } from "preact/hooks";
import { inertAround, trapTab, useDockedSheet } from "./modalSheet.ts";

export function useItemSheet(dockable = true) {
  const [pinnedId, setPinned] = useState<number | null>(null);
  const [peekId, setPeek] = useState<number | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const side = useRef<HTMLDivElement>(null);
  const opener = useRef<HTMLElement | null>(null);
  const returningFocus = useRef(false);
  const releaseBackground = useRef(() => {});
  const docked = useDockedSheet() && dockable;
  const modal = pinnedId !== null && !docked;
  const sheetNode = () =>
    side.current?.querySelector<HTMLElement>(".item-sheet");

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
    releaseBackground.current();
    if (pinnedId === null && !focusLost) return;
    const target = opener.current?.isConnected
      ? opener.current
      : root.current?.querySelector<HTMLElement>("[data-primary]");
    returningFocus.current = true;
    target?.focus();
    returningFocus.current = false;
  };
  useEffect(() => {
    const sheet = sheetNode();
    if (!modal || !sheet) return;
    releaseBackground.current = inertAround(sheet);
    if (!sheet.contains(document.activeElement)) {
      sheet.focus({ preventScroll: true });
    }
    return () => releaseBackground.current();
  });
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (root.current?.closest("[inert]")) return;
      const sheet = sheetNode();
      if (!sheet?.getClientRects().length) return;
      if (event.code === "Tab" && modal) return trapTab(sheet, event);
      if (event.code !== "Escape" || event.repeat) return;
      event.preventDefault();
      event.stopPropagation();
      close();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  });

  return {
    root,
    side,
    pinnedId,
    modal,
    shownId: pinnedId ?? peekId,
    open,
    peek,
    pinPeeked,
    close,
    reset,
  };
}
