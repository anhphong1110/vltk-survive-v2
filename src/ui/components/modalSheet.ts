import { useEffect, useState } from "preact/hooks";

const DOCKED_SHEET_QUERY =
  "(min-width: 760px) and (min-height: 561px) and (pointer: fine)";

const TAB_STOPS =
  "button:not([disabled]), input, select, textarea, summary, [href]";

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

export function trapTab(sheet: HTMLElement, event: KeyboardEvent): void {
  const stops = [...sheet.querySelectorAll<HTMLElement>(TAB_STOPS)];
  const first = stops[0];
  const last = stops.at(-1);
  const active = document.activeElement;
  const leaving = event.shiftKey
    ? active === first || active === sheet
    : active === last;
  if (!leaving && sheet.contains(active)) return;
  event.preventDefault();
  (event.shiftKey ? last : first)?.focus();
}
