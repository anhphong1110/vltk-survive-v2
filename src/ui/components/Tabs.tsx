import type { ComponentChildren } from "preact";
import { useId } from "preact/hooks";
import { moveArrowFocus } from "./arrowNav.ts";

export interface TabsProps<T extends string> {
  readonly label: string;
  readonly tabs: readonly { readonly id: T; readonly label: string }[];
  readonly active: T;
  readonly onSelect: (id: T) => void;
  readonly children: ComponentChildren;
}

export function Tabs<T extends string>({
  label,
  tabs,
  active,
  onSelect,
  children,
}: TabsProps<T>) {
  const id = useId();
  return (
    <>
      <div
        class="tabs"
        role="tablist"
        aria-label={label}
        onKeyDown={(event) => moveArrowFocus(event, "[role=tab]")}
      >
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            id={`${id}-${tab.id}`}
            aria-selected={tab.id === active}
            aria-controls={`${id}-panel`}
            tabIndex={tab.id === active ? 0 : -1}
            data-primary={tab.id === active ? true : undefined}
            onClick={() => onSelect(tab.id)}
          >
            {tab.label}
          </button>
        ))}
      </div>
      <div
        class="tab-panel"
        role="tabpanel"
        id={`${id}-panel`}
        aria-labelledby={`${id}-${active}`}
      >
        {children}
      </div>
    </>
  );
}
