import {
  joystickTravel,
  type JoystickAnchor,
  type JoystickState,
} from "./virtualJoystick.ts";

export interface JoystickView {
  render(state: Readonly<JoystickState>): void;
  anchor(): JoystickAnchor | null;
  dispose(): void;
}

function createPart(className: string): HTMLDivElement {
  const part = document.createElement("div");
  part.className = className;
  part.hidden = true;
  return part;
}

export function createJoystickView(parent: HTMLElement): JoystickView {
  const base = createPart("joystick-base");
  const knob = createPart("joystick-knob");
  parent.append(base, knob);
  return {
    render(state) {
      const visible = state.shown || state.active;
      base.hidden = !visible;
      knob.hidden = !visible;
      knob.style.transform = `translate(${state.offsetX}px, ${state.offsetY}px)`;
    },
    anchor() {
      if (base.hidden) return null;
      const rect = base.getBoundingClientRect();
      return {
        x: rect.left + rect.width / 2,
        y: rect.top + rect.height / 2,
        travel: joystickTravel(rect.width),
      };
    },
    dispose() {
      base.remove();
      knob.remove();
    },
  };
}
