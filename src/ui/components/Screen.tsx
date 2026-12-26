import type { ComponentChildren } from "preact";

export interface ScreenProps {
  readonly label: string;
  readonly variant: string;
  readonly initialFocus?: "primary" | "panel";
  readonly children: ComponentChildren;
}

export function Screen({
  label,
  variant,
  initialFocus = "primary",
  children,
}: ScreenProps) {
  return (
    <div class={`screen screen-${variant}`} data-focus={initialFocus}>
      <div
        class="panel"
        role="dialog"
        aria-modal="true"
        aria-label={label}
        tabIndex={-1}
      >
        {children}
      </div>
    </div>
  );
}

function focusDefault(screen: HTMLElement): void {
  const primary =
    screen.dataset.focus === "primary"
      ? screen.querySelector<HTMLElement>("[data-primary]")
      : null;
  (primary ?? screen.querySelector<HTMLElement>(".panel"))?.focus();
}

export function createFocusKeeper(container: HTMLElement) {
  const openers = new Map<HTMLElement, Element | null>();
  return (focusedBeforeRender: Element | null): void => {
    let opener: Element | null = null;
    for (const [screen, element] of openers) {
      if (screen.isConnected) continue;
      openers.delete(screen);
      opener ??= element;
    }
    const top = [
      ...container.querySelectorAll<HTMLElement>(".screen"),
    ].pop();
    if (!top) return;
    if (!openers.has(top)) openers.set(top, focusedBeforeRender);
    if (top.contains(document.activeElement)) return;
    if (opener instanceof HTMLElement && top.contains(opener)) opener.focus();
    else focusDefault(top);
  };
}
