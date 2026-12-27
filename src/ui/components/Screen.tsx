import type { ComponentChildren } from "preact";
import { useEffect, useRef } from "preact/hooks";
import type { FocusTarget } from "./focusKeeper.ts";
import { trapTab } from "./modalSheet.ts";

export interface ScreenProps {
  readonly label: string;
  readonly variant: string;
  readonly initialFocus?: FocusTarget;
  readonly noBack?: boolean;
  readonly children: ComponentChildren;
}

function trapScreenTab(event: KeyboardEvent): void {
  if (event.code !== "Tab") return;
  const screen = event.currentTarget as HTMLElement;
  if (screen.querySelector('.item-sheet[role="dialog"]')) return;
  trapTab(screen, event);
}

export function Screen({
  label,
  variant,
  initialFocus = "primary",
  noBack = false,
  children,
}: ScreenProps) {
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    root.current?.dispatchEvent(
      new CustomEvent("screenmount", { bubbles: true }),
    );
  }, []);
  return (
    <div
      ref={root}
      class={`screen screen-${variant}`}
      data-focus={initialFocus}
      onKeyDown={trapScreenTab}
    >
      <div
        class="panel"
        role="dialog"
        aria-modal="true"
        aria-label={label}
        tabIndex={-1}
      >
        {children}
      </div>
      <p class="pad-hints" aria-hidden="true">
        <span>
          <kbd>A</kbd> Chọn
        </span>
        {!noBack && (
          <span>
            <kbd>B</kbd> Quay lại
          </span>
        )}
        <span class="pad-tabs">
          <kbd>LB</kbd>/<kbd>RB</kbd> Đổi tab
        </span>
        <span>
          <kbd>Start</kbd> Tạm dừng
        </span>
      </p>
    </div>
  );
}
