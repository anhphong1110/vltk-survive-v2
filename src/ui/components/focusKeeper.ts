const FOCUS_TARGETS = {
  primary: "[data-primary]",
  card: ".level-card",
  panel: ".panel",
  node: '[data-node][aria-current="true"]',
  tab: '[role="tab"][aria-selected="true"]',
  field: ".setting input",
  item: ".gear-button",
  history: ".history-head",
  sect: '.sect-card[aria-disabled="false"]',
} as const;

export type FocusTarget = keyof typeof FOCUS_TARGETS;

const MENU_VARIANTS = [
  "title",
  "sects",
  "confirm",
  "codex",
  "history",
  "settings",
  "credits",
  "result",
];

function focusDefault(screen: HTMLElement): void {
  const target = (screen.dataset.focus ?? "primary") as FocusTarget;
  for (const selector of [
    FOCUS_TARGETS[target],
    FOCUS_TARGETS.primary,
    FOCUS_TARGETS.panel,
  ]) {
    const node = screen.querySelector<HTMLElement>(selector);
    if (node) return node.focus();
  }
}

function isMenu(screen: HTMLElement): boolean {
  return MENU_VARIANTS.some((variant) =>
    screen.classList.contains(`screen-${variant}`),
  );
}

export function createFocusKeeper(container: HTMLElement) {
  const openers = new Map<HTMLElement, Element | null>();
  let lastFocused: Element | null = null;
  let returnKey: string | undefined;

  const closedOpener = (): Element | null => {
    let opener: Element | null = null;
    for (const [screen, element] of openers) {
      if (screen.isConnected) continue;
      openers.delete(screen);
      opener ??= element;
    }
    return opener;
  };

  const returnTarget = (
    top: HTMLElement,
    opener: Element | null,
  ): HTMLElement | null => {
    if (opener instanceof HTMLElement && top.contains(opener)) return opener;
    if (returnKey === undefined) return null;
    return top.querySelector<HTMLElement>(`[data-focus-key="${returnKey}"]`);
  };

  return (focusedBeforeRender: Element | null): void => {
    if (focusedBeforeRender && focusedBeforeRender !== document.body) {
      lastFocused = focusedBeforeRender;
      const key = (focusedBeforeRender as HTMLElement).dataset?.focusKey;
      if (key !== undefined) returnKey = key;
    }
    const opener = closedOpener();
    const top = [
      ...container.querySelectorAll<HTMLElement>(".screen"),
    ].pop();
    if (container.querySelector(".hud") || (top && !isMenu(top))) {
      returnKey = undefined;
    }
    if (!top) return;
    const opened = !openers.has(top);
    if (opened) openers.set(top, lastFocused);
    if (top.contains(document.activeElement)) return;
    const target =
      opened || opener !== null ? returnTarget(top, opener) : null;
    if (target) target.focus();
    else focusDefault(top);
  };
}
