import type { NavDirection } from "./gamepad.ts";
import type { MenuPort } from "./padRouter.ts";
import { nearestInDirection } from "./spatialNav.ts";

const FOCUSABLE =
  'button:not([disabled]), input:not([disabled]), select:not([disabled]), summary, [href], [role="tab"], [tabindex]:not([tabindex="-1"])';
const SCROLL_STEP = 120;

function topScreen(view: ParentNode): HTMLElement | null {
  const screens = [...view.querySelectorAll<HTMLElement>(".screen")];
  return screens.filter((screen) => !screen.closest("[inert]")).pop() ?? null;
}

function usable(screen: HTMLElement, selector: string): HTMLElement[] {
  return [...screen.querySelectorAll<HTMLElement>(selector)].filter(
    (node) => !node.closest("[inert]") && node.getClientRects().length > 0,
  );
}

function focused(targets: readonly HTMLElement[]): HTMLElement | null {
  return targets.find((node) => node === document.activeElement) ?? null;
}

function announce(node: HTMLElement): void {
  for (const type of ["input", "change"]) {
    node.dispatchEvent(new Event(type, { bubbles: true }));
  }
}

function adjustValue(node: HTMLElement, step: 1 | -1): boolean {
  if (node instanceof HTMLInputElement && node.type === "range") {
    if (step > 0) node.stepUp();
    else node.stepDown();
  } else if (node instanceof HTMLSelectElement) {
    const last = node.options.length - 1;
    node.selectedIndex = Math.min(
      last,
      Math.max(0, node.selectedIndex + step),
    );
  } else {
    return false;
  }
  announce(node);
  return true;
}

function scrollScreen(screen: HTMLElement, step: 1 | -1): boolean {
  const room =
    step > 0
      ? screen.scrollHeight - screen.clientHeight - screen.scrollTop
      : screen.scrollTop;
  if (room < 1) return false;
  screen.scrollBy({ top: step * SCROLL_STEP });
  return true;
}

function moveFrom(
  screen: HTMLElement,
  targets: readonly HTMLElement[],
  current: HTMLElement,
  direction: NavDirection,
): void {
  const others = targets.filter((node) => node !== current);
  const found = nearestInDirection(
    current.getBoundingClientRect(),
    others.map((node) => node.getBoundingClientRect()),
    direction,
  );
  if (found >= 0) return others[found]!.focus();
  const step = direction === "down" || direction === "right" ? 1 : -1;
  const vertical = direction === "up" || direction === "down";
  if (vertical && scrollScreen(screen, step)) return;
  const index = targets.indexOf(current) + step;
  targets[(index + targets.length) % targets.length]!.focus();
}

function handledByScreen(
  screen: HTMLElement,
  type: "padmove" | "padshoulder" | "padsecondary",
  detail?: NavDirection | 1 | -1,
): boolean {
  const target = screen.contains(document.activeElement)
    ? document.activeElement!
    : screen;
  return !target.dispatchEvent(
    new CustomEvent(type, { detail, bubbles: true, cancelable: true }),
  );
}

function move(screen: HTMLElement, direction: NavDirection): void {
  if (handledByScreen(screen, "padmove", direction)) return;
  const targets = usable(screen, FOCUSABLE);
  const current = focused(targets);
  const horizontal = direction === "left" || direction === "right";
  const step = direction === "left" || direction === "up" ? -1 : 1;
  if (current) {
    if (horizontal && adjustValue(current, step)) return;
    return moveFrom(screen, targets, current, direction);
  }
  if (!horizontal && scrollScreen(screen, step)) return;
  (screen.querySelector<HTMLElement>("[data-primary]") ?? targets[0])?.focus();
}

function confirm(screen: HTMLElement): void {
  const current = focused(usable(screen, FOCUSABLE));
  if (current) current.click();
  else screen.querySelector<HTMLElement>("[data-primary]")?.focus();
}

function cancel(screen: HTMLElement): void {
  const target = screen.contains(document.activeElement)
    ? document.activeElement!
    : screen;
  target.dispatchEvent(
    new KeyboardEvent("keydown", {
      key: "Escape",
      code: "Escape",
      bubbles: true,
      cancelable: true,
    }),
  );
}

function secondary(screen: HTMLElement): void {
  if (handledByScreen(screen, "padsecondary")) return;
  const action = usable(screen, "[data-secondary]")[0];
  (action ?? focused(usable(screen, FOCUSABLE)))?.click();
}

function switchTab(screen: HTMLElement, step: 1 | -1): void {
  if (handledByScreen(screen, "padshoulder", step)) return;
  const tabs = usable(screen, '[role="tablist"] [role="tab"]');
  const selected = tabs.findIndex(
    (tab) => tab.getAttribute("aria-selected") === "true",
  );
  if (selected < 0) return;
  const next = tabs[(selected + step + tabs.length) % tabs.length]!;
  next.focus();
  next.click();
}

export function createDomMenu(view: ParentNode): MenuPort {
  const onTop = (run: (screen: HTMLElement) => void): void => {
    const screen = topScreen(view);
    if (screen) run(screen);
  };
  return {
    move: (direction) => onTop((screen) => move(screen, direction)),
    confirm: () => onTop(confirm),
    cancel: () => onTop(cancel),
    secondary: () => onTop(secondary),
    switchTab: (step) => onTop((screen) => switchTab(screen, step)),
  };
}
