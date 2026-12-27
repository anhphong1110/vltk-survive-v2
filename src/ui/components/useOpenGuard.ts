import { useEffect, useRef } from "preact/hooks";

const OPEN_GUARD_MS = 250;

export function useOpenGuard(key?: unknown): (action: () => void) => void {
  const openedAt = useRef(performance.now());
  useEffect(() => {
    openedAt.current = performance.now();
  }, [key]);
  return (action) => {
    if (performance.now() - openedAt.current >= OPEN_GUARD_MS) action();
  };
}
