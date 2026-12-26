const TOGGLE_CODES: ReadonlySet<string> = new Set(["F9", "Backquote"]);
const TEXT_ENTRY_SELECTOR = "input, select, textarea, [contenteditable]";

interface ClosestTarget {
  closest?(selector: string): unknown;
}

export function isToggleKey(event: KeyboardEvent): boolean {
  if (!TOGGLE_CODES.has(event.code) || event.repeat) return false;
  const { ctrlKey, metaKey, altKey, shiftKey } = event;
  if (ctrlKey || metaKey || altKey || shiftKey) return false;
  const target = event.target as ClosestTarget | null;
  return !target?.closest?.(TEXT_ENTRY_SELECTOR);
}

export function listenForToggle(
  keyTarget: EventTarget,
  toggle: () => void,
): () => void {
  const listener = (event: Event): void => {
    if (!isToggleKey(event as KeyboardEvent)) return;
    event.preventDefault();
    toggle();
  };
  keyTarget.addEventListener("keydown", listener);
  return () => keyTarget.removeEventListener("keydown", listener);
}
