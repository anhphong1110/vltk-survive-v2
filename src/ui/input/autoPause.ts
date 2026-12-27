export interface AutoPauseOptions {
  readonly page: EventTarget & { readonly hidden: boolean };
  readonly view: EventTarget;
  readonly gamepadActive: () => boolean;
  readonly pause: () => void;
}

export function bindAutoPause({
  page,
  view,
  gamepadActive,
  pause,
}: AutoPauseOptions): () => void {
  const listeners = new AbortController();
  const options = { signal: listeners.signal };
  page.addEventListener(
    "visibilitychange",
    () => {
      if (page.hidden) pause();
    },
    options,
  );
  view.addEventListener("blur", () => pause(), options);
  view.addEventListener(
    "gamepaddisconnected",
    () => {
      if (gamepadActive()) pause();
    },
    options,
  );
  return () => listeners.abort();
}
