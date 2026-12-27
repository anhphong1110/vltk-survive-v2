const ARROW_STEPS: Readonly<Record<string, number>> = {
  ArrowLeft: -1,
  ArrowUp: -1,
  ArrowRight: 1,
  ArrowDown: 1,
};

export function moveArrowFocus(event: KeyboardEvent, selector: string): void {
  const step = ARROW_STEPS[event.code];
  if (step === undefined) return;
  if (event.repeat) {
    event.preventDefault();
    return;
  }
  const container = event.currentTarget as HTMLElement;
  const items = [...container.querySelectorAll<HTMLElement>(selector)];
  if (items.length === 0) return;
  event.preventDefault();
  const current = items.findIndex((item) =>
    item.contains(event.target as Node),
  );
  const next = current < 0 ? 0 : (current + step + items.length) % items.length;
  items[next]!.focus();
}

export function moveVerticalFocus(
  event: KeyboardEvent,
  selector: string,
): void {
  if (event.code !== "ArrowUp" && event.code !== "ArrowDown") return;
  if ((event.target as Element).tagName === "SELECT") return;
  moveArrowFocus(event, selector);
}

export function moveChoiceFocus(event: KeyboardEvent, selector: string): void {
  if (event.repeat && (event.code === "Space" || event.code === "Enter")) {
    event.preventDefault();
    return;
  }
  moveArrowFocus(event, selector);
}
