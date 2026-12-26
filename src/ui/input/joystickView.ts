import type { JoystickState } from "./virtualJoystick.ts";

export interface JoystickView {
  render(state: Readonly<JoystickState>): void;
  dispose(): void;
}

function createPart(className: string): HTMLDivElement {
  const part = document.createElement("div");
  part.className = className;
  part.hidden = true;
  return part;
}

function moveTo(part: HTMLDivElement, x: number, y: number): void {
  part.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%)`;
}

export function createJoystickView(parent: HTMLElement): JoystickView {
  const base = createPart("joystick-base");
  const knob = createPart("joystick-knob");
  parent.append(base, knob);
  return {
    render(state) {
      base.hidden = !state.active;
      knob.hidden = !state.active;
      moveTo(base, state.originX, state.originY);
      moveTo(knob, state.knobX, state.knobY);
    },
    dispose() {
      base.remove();
      knob.remove();
    },
  };
}
