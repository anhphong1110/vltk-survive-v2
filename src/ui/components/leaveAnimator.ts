const LEAVE_MS = 120;

function reducedMotion(container: HTMLElement): boolean {
  return (
    container.classList.contains("reduced-motion") ||
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

function fadeOut(container: HTMLElement, screen: HTMLElement): void {
  const ghost = screen.cloneNode(true) as HTMLElement;
  ghost.classList.add("leaving");
  ghost.inert = true;
  ghost.setAttribute("aria-hidden", "true");
  container.append(ghost);
  window.setTimeout(() => ghost.remove(), LEAVE_MS);
}

export function createLeaveAnimator(container: HTMLElement, view: HTMLElement) {
  return (render: () => void): void => {
    const open = view.querySelectorAll<HTMLElement>(".screen");
    const before = [...open];
    render();
    if (reducedMotion(container)) return;
    for (const screen of before) {
      if (!screen.isConnected) fadeOut(container, screen);
    }
  };
}
