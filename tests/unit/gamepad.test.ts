import { describe, expect, test, vi } from "vitest";
import type { SimInput } from "../../src/contracts/index.ts";
import { createIdleInput } from "../../src/sim/fixture.ts";
import { Controls, type InputMode } from "../../src/ui/input/controls.ts";
import {
  GamepadInput,
  PAD,
  type PadState,
} from "../../src/ui/input/gamepad.ts";
import type { MenuPort } from "../../src/ui/input/padRouter.ts";
import { nearestInDirection } from "../../src/ui/input/spatialNav.ts";

function fakePad() {
  const buttons = Array.from({ length: 17 }, () => ({ pressed: false }));
  const axes = [0, 0, 0, 0];
  const playEffect = vi.fn(() => Promise.resolve());
  const state: PadState = {
    buttons,
    axes,
    vibrationActuator: { playEffect },
  };
  return {
    state,
    axes,
    playEffect,
    set: (button: number, pressed: boolean) =>
      (buttons[button]!.pressed = pressed),
  };
}

function setup() {
  const pad = fakePad();
  const keyTarget = new EventTarget();
  const modes: InputMode[] = [];
  const menu: MenuPort = {
    move: vi.fn(),
    confirm: vi.fn(),
    cancel: vi.fn(),
    secondary: vi.fn(),
    switchTab: vi.fn(),
  };
  const onPause = vi.fn();
  const onInventory = vi.fn();
  const controls = new Controls({
    keyTarget,
    surface: Object.assign(new EventTarget(), {
      getBoundingClientRect: () => ({
        left: 0,
        top: 0,
        width: 400,
        height: 800,
      }),
    }),
    projector: {
      screenToGround: (_x, _y, out) => out,
      screenDirectionToGround: (right, up, out) => {
        out.x = right;
        out.z = -up;
        return out;
      },
    },
    touch: false,
    onBack: vi.fn(),
    onPause,
    onRestart: vi.fn(),
    onInventory,
    gamepad: new GamepadInput(() => [null, pad.state]),
    menu,
    onInputMode: (mode) => modes.push(mode),
  });
  let nowMs = 0;
  const poll = (advanceMs = 16) => {
    nowMs += advanceMs;
    controls.poll(nowMs);
  };
  const tap = (button: number) => {
    pad.set(button, true);
    poll();
    pad.set(button, false);
    poll();
  };
  const sample = (): SimInput => {
    const input = createIdleInput();
    controls.sample(input, 0, 0);
    return input;
  };
  const emit = (type: string, props: object) =>
    keyTarget.dispatchEvent(Object.assign(new Event(type), props));
  return {
    pad,
    controls,
    modes,
    menu,
    onPause,
    onInventory,
    poll,
    tap,
    sample,
    emit,
  };
}

describe("input modes", () => {
  test("switches between gamepad, keyboard and touch", () => {
    const { pad, controls, modes, poll, emit } = setup();
    pad.axes[0] = 0.2;
    poll();
    expect(controls.inputMode).toBe("keyboard");
    pad.axes[0] = 0.5;
    poll();
    emit("keydown", { code: "KeyW" });
    poll();
    emit("pointerdown", { pointerType: "touch" });
    expect(modes).toEqual(["gamepad", "keyboard", "touch"]);
  });

  test("sticks move and aim with assist, releasing returns to auto", () => {
    const { pad, tap, poll, sample, controls } = setup();
    controls.applyAutoAim(false, true);
    tap(PAD.lt);
    pad.axes[0] = 1;
    pad.axes[2] = 0.2;
    poll();
    expect(sample()).toMatchObject({
      moveX: 1,
      autoAim: true,
      aimAssist: false,
    });
    pad.axes[2] = 0;
    pad.axes[3] = 1;
    poll();
    expect(sample()).toMatchObject({
      autoAim: false,
      aimAssist: true,
      aimZ: 1,
    });
    pad.axes[3] = 0;
    poll();
    expect(sample()).toMatchObject({ autoAim: true, aimAssist: false });
  });

  test("maps gameplay buttons", () => {
    const { tap, sample, controls, onPause } = setup();
    tap(PAD.a);
    tap(PAD.lb);
    tap(PAD.y);
    expect(sample()).toMatchObject({
      dash: true,
      buffSlot0: true,
      buffSlot1: true,
    });
    expect(controls.autoAim).toBe(true);
    tap(PAD.r3);
    expect(controls.autoAim).toBe(false);
    tap(PAD.select);
    expect(controls.autoAim).toBe(true);
    tap(PAD.start);
    expect(onPause).toHaveBeenCalledTimes(1);
  });

  test("maps menu buttons while the sim is inactive", () => {
    const { tap, controls, menu, onPause, onInventory } = setup();
    controls.setActive(false);
    for (const button of [PAD.a, PAD.b, PAD.x, PAD.y, PAD.lb, PAD.rb]) {
      tap(button);
    }
    tap(PAD.start);
    expect(menu.confirm).toHaveBeenCalledTimes(1);
    expect(menu.cancel).toHaveBeenCalledTimes(1);
    expect(menu.secondary).toHaveBeenCalledTimes(1);
    expect(menu.switchTab).toHaveBeenNthCalledWith(1, -1);
    expect(menu.switchTab).toHaveBeenNthCalledWith(2, 1);
    expect(onInventory).toHaveBeenCalledTimes(1);
    expect(onPause).toHaveBeenCalledTimes(1);
  });

  test("repeats held menu navigation after 380ms then every 110ms", () => {
    const { pad, controls, menu, poll } = setup();
    controls.setActive(false);
    pad.set(PAD.down, true);
    poll();
    poll(379);
    expect(menu.move).toHaveBeenCalledTimes(1);
    poll(1);
    poll(109);
    expect(menu.move).toHaveBeenCalledTimes(2);
    poll(1);
    expect(menu.move).toHaveBeenCalledTimes(3);
    pad.set(PAD.down, false);
    pad.axes[0] = -0.27;
    poll();
    expect(menu.move).toHaveBeenCalledTimes(3);
    pad.axes[0] = -0.5;
    poll();
    expect(menu.move).toHaveBeenLastCalledWith("left");
  });

  test("rumbles only when shake and motion are allowed", () => {
    const { pad, tap, controls } = setup();
    tap(PAD.a);
    controls.rumble({ screenShake: false }, 1000);
    controls.rumble({ screenShake: true, reducedMotion: true }, 2000);
    expect(pad.playEffect).not.toHaveBeenCalled();
    controls.rumble({ screenShake: true }, 3000);
    expect(pad.playEffect).toHaveBeenCalledTimes(1);
  });
});

test("prefers the standard pad with the most recent input", () => {
  const generic = fakePad();
  const idle = fakePad();
  const used = fakePad();
  const pads: PadState[] = [
    generic.state,
    { ...idle.state, mapping: "standard" },
    { ...used.state, mapping: "standard" },
  ];
  const input = new GamepadInput(() => pads);
  const pressed = (pad: typeof used, nowMs: number) => {
    pad.set(PAD.a, true);
    input.poll(nowMs);
    const seen = input.justPressed(PAD.a);
    pad.set(PAD.a, false);
    input.poll(nowMs + 16);
    return seen;
  };
  expect(pressed(generic, 0)).toBe(false);
  expect(pressed(idle, 100)).toBe(true);
  expect(pressed(used, 200)).toBe(true);
  input.pulse(1000);
  expect(used.playEffect).toHaveBeenCalledTimes(1);
  pads.length = 1;
  expect(pressed(generic, 2000)).toBe(true);
});

test("spatial navigation picks the closest box in the direction", () => {
  const box = (left: number, top: number) => ({
    left,
    top,
    width: 40,
    height: 40,
  });
  const others = [box(100, 0), box(0, 60), box(100, 60)];
  expect(nearestInDirection(box(0, 0), others, "right")).toBe(0);
  expect(nearestInDirection(box(0, 0), others, "down")).toBe(1);
  expect(nearestInDirection(box(0, 0), others, "up")).toBe(-1);
});
