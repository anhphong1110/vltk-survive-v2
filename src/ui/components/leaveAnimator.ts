const LEAVE_MS = 120;

function reducedMotion(container: HTMLElement): boolean {
  return (
    container.classList.contains("reduced-motion") ||
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

interface OpenScreen {
  readonly screen: HTMLElement;
  readonly scrollTop: number;
  readonly scrollLeft: number;
}

function capture(screen: HTMLElement): OpenScreen {
  const { scrollTop, scrollLeft } = screen;
  return { screen, scrollTop, scrollLeft };
}

function copySelectValues(from: HTMLElement, to: HTMLElement): void {
  const copies = to.querySelectorAll("select");
  from.querySelectorAll("select").forEach((select, index) => {
    copies[index]!.value = select.value;
  });
}

function fadeOut(container: HTMLElement, open: OpenScreen): void {
  const ghost = open.screen.cloneNode(true) as HTMLElement;
  copySelectValues(open.screen, ghost);
  ghost.classList.add("leaving");
  ghost.inert = true;
  ghost.setAttribute("aria-hidden", "true");
  container.append(ghost);
  ghost.scrollTop = open.scrollTop;
  ghost.scrollLeft = open.scrollLeft;
  window.setTimeout(() => ghost.remove(), LEAVE_MS);
}

export function createLeaveAnimator(container: HTMLElement, view: HTMLElement) {
  return (render: () => void): void => {
    const screens = view.querySelectorAll<HTMLElement>(".screen");
    const before = Array.from(screens, capture);
    render();
    if (reducedMotion(container)) return;
    for (const open of before) {
      if (!open.screen.isConnected) fadeOut(container, open);
    }
  };
}
