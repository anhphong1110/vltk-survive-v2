import type { SimInput } from "../../src/contracts/index.ts";
import {
  Controls,
  type GroundProjector,
} from "../../src/ui/input/controls.ts";
import { GamepadInput, PAD } from "../../src/ui/input/gamepad.ts";
import {
  JOYSTICK_DEAD_ZONE_PX,
  defaultJoystickAnchor,
} from "../../src/ui/input/virtualJoystick.ts";

export const DEVICES = ["mouse", "gamepad", "touch"] as const;
export type Device = (typeof DEVICES)[number];

export interface AimIntent {
  readonly hero: { readonly x: number; readonly z: number };
  readonly angle: number | null;
  readonly distance: number;
}

const RECT = { left: 0, top: 0, width: 400, height: 800 };
const GROUND_PER_NDC = 100;
const PAD_MOVE_DEADZONE = 0.18;
const TOUCH_POINTER = 1;
const FRAME_MS = 1000 / 60;

const projector: GroundProjector = {
  screenToGround(ndcX, ndcY, out) {
    out.x = ndcX * GROUND_PER_NDC;
    out.z = -ndcY * GROUND_PER_NDC;
    return out;
  },
  screenDirectionToGround(right, up, out) {
    out.x = right;
    out.z = -up;
    return out;
  },
};

class Surface extends EventTarget {
  getBoundingClientRect() {
    return RECT;
  }
}

function emit(target: EventTarget, type: string, props: object): void {
  target.dispatchEvent(
    Object.assign(new Event(type, { cancelable: true }), props),
  );
}

function pastDeadZone(magnitude: number, deadZone: number): number {
  return magnitude === 0 ? 0 : deadZone + magnitude * (1 - deadZone);
}

export function createRig(device: Device) {
  const keys = new EventTarget();
  const surface = new Surface();
  const pad = {
    buttons: Array.from({ length: 17 }, () => ({ pressed: false })),
    axes: [0, 0, 0, 0],
    mapping: "standard",
  };
  const controls = new Controls({
    keyTarget: keys,
    surface,
    projector,
    touch: device === "touch",
    onBack: () => {},
    onPause: () => {},
    onRestart: () => {},
    gamepad: new GamepadInput(() => [pad]),
  });
  const held = new Set<string>();
  const anchor = defaultJoystickAnchor(RECT);

  const pointer = (
    type: string,
    pointerType: string,
    clientX: number,
    clientY: number,
  ) =>
    emit(surface, type, {
      pointerType,
      pointerId: TOUCH_POINTER,
      clientX,
      clientY,
    });
  if (device === "touch") pointer("pointerdown", "touch", anchor.x, anchor.y);

  const hold = (code: string, down: boolean) => {
    if (down === held.has(code)) return;
    if (down) held.add(code);
    else held.delete(code);
    emit(keys, down ? "keydown" : "keyup", { code });
  };

  const mouse = (input: SimInput, press: boolean, aim: AimIntent) => {
    const moving = input.moveX !== 0 || input.moveZ !== 0;
    const bearing = Math.atan2(input.moveZ, input.moveX);
    const sector = Math.round(bearing / (Math.PI / 4)) * (Math.PI / 4);
    const x = moving ? Math.round(Math.cos(sector)) : 0;
    const z = moving ? Math.round(Math.sin(sector)) : 0;
    hold("KeyD", x > 0);
    hold("KeyA", x < 0);
    hold("KeyS", z > 0);
    hold("KeyW", z < 0);
    hold("Space", press && input.dash);
    hold("KeyQ", press && input.buffSlot0);
    hold("KeyE", press && input.buffSlot1);
    if (aim.angle === null) return;
    const groundX = aim.hero.x + Math.cos(aim.angle) * aim.distance;
    const groundZ = aim.hero.z + Math.sin(aim.angle) * aim.distance;
    pointer(
      "pointermove",
      "mouse",
      ((groundX / GROUND_PER_NDC + 1) / 2) * RECT.width,
      ((groundZ / GROUND_PER_NDC + 1) / 2) * RECT.height,
    );
  };

  const gamepad = (
    input: SimInput,
    press: boolean,
    aim: AimIntent,
    tick: number,
  ) => {
    const magnitude = Math.min(1, Math.hypot(input.moveX, input.moveZ));
    const reach = pastDeadZone(magnitude, PAD_MOVE_DEADZONE);
    const bearing = Math.atan2(input.moveZ, input.moveX);
    pad.axes[0] = Math.cos(bearing) * reach;
    pad.axes[1] = Math.sin(bearing) * reach;
    pad.axes[2] = aim.angle === null ? 0 : Math.cos(aim.angle);
    pad.axes[3] = aim.angle === null ? 0 : Math.sin(aim.angle);
    pad.buttons[PAD.a]!.pressed = press && input.dash;
    pad.buttons[PAD.x]!.pressed = press && input.buffSlot0;
    pad.buttons[PAD.y]!.pressed = press && input.buffSlot1;
    controls.poll(tick * FRAME_MS);
  };

  const touch = (input: SimInput, press: boolean) => {
    const magnitude = Math.min(1, Math.hypot(input.moveX, input.moveZ));
    const deadZone = JOYSTICK_DEAD_ZONE_PX / anchor.travel;
    const reach = pastDeadZone(magnitude, deadZone) * anchor.travel;
    const bearing = Math.atan2(input.moveZ, input.moveX);
    pointer(
      "pointermove",
      "touch",
      anchor.x + Math.cos(bearing) * reach,
      anchor.y + Math.sin(bearing) * reach,
    );
    if (press && input.dash) controls.pressDash();
    if (press && input.buffSlot0) controls.pressBuff(0);
    if (press && input.buffSlot1) controls.pressBuff(1);
  };

  const devices = { mouse, gamepad, touch };
  return {
    controls,
    drive(intent: SimInput, tick: number, aim: AimIntent): void {
      devices[device](intent, tick % 2 === 0, aim, tick);
    },
  };
}
