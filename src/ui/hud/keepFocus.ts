export function keepFocus(event: Event): void {
  event.preventDefault();
}

export function pointerAction(action: () => void) {
  return {
    onPointerDown: (event: PointerEvent) => {
      event.preventDefault();
      action();
    },
    onClick: (event: MouseEvent) => {
      if (event.detail === 0) action();
    },
    onMouseDown: keepFocus,
  };
}
