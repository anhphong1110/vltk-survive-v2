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

export function focusTopScreen(container: HTMLElement): void {
  const screen = [...container.querySelectorAll<HTMLElement>(".screen")].pop();
  if (!screen || screen.contains(document.activeElement)) return;
  const primary =
    screen.dataset.focus === "primary"
      ? screen.querySelector<HTMLElement>("[data-primary]")
      : null;
  (primary ?? screen.querySelector<HTMLElement>(".panel"))?.focus();
}
