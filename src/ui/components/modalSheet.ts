import { useEffect, useState } from "preact/hooks";

const DOCKED_SHEET_QUERY =
  "(min-width: 760px) and (min-height: 561px) and (pointer: fine)";

const TAB_STOPS =
  'button:not([disabled]), input, select, textarea, summary, [href], [tabindex]:not([tabindex="-1"])';

export function useDockedSheet(): boolean {
  const [docked, setDocked] = useState(
    () => window.matchMedia(DOCKED_SHEET_QUERY).matches,
  );
  useEffect(() => {
    const query = window.matchMedia(DOCKED_SHEET_QUERY);
    const update = () => setDocked(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  return docked;
}

export function inertAround(sheet: HTMLElement): () => void {
  const silenced: HTMLElement[] = [];
  let node = sheet;
  while (node.parentElement && !node.classList.contains("screen")) {
    for (const sibling of node.parentElement.children) {
      if (sibling === node || !(sibling instanceof HTMLElement)) continue;
      if (sibling.inert) continue;
      sibling.inert = true;
      silenced.push(sibling);
    }
    node = node.parentElement;
  }
  return () => {
    for (const element of silenced.splice(0)) element.inert = false;
  };
}

export function trapTab(layer: HTMLElement, event: KeyboardEvent): void {
  const stops = [...layer.querySelectorAll<HTMLElement>(TAB_STOPS)].filter(
    (node) => node.tabIndex >= 0 && !node.closest("[inert]"),
  );
  const active = document.activeElement;
  const side = event.shiftKey
    ? Node.DOCUMENT_POSITION_FOLLOWING
    : Node.DOCUMENT_POSITION_PRECEDING;
  const inside = active !== null && active !== layer && layer.contains(active);
  if (inside && stops.some((s) => s.compareDocumentPosition(active) & side)) {
    return;
  }
  event.preventDefault();
  (event.shiftKey ? stops.at(-1) : stops[0])?.focus();
}
