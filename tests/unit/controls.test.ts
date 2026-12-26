import { describe, expect, test, vi } from "vitest";
import type { SimInput } from "../../src/contracts/index.ts";
import { createIdleInput } from "../../src/sim/fixture.ts";
import {
  Controls,
  type ControlsOptions,
  type GroundProjector,
} from "../../src/ui/input/controls.ts";
import { joystickVector, keyboardVector } from "../../src/ui/input/inputMath.ts";

const projector: GroundProjector = {
  screenToGround(ndcX, ndcY, out) {
    out.x = ndcX * 100;
    out.z = -ndcY * 100;
    return out;
  },
  screenDirectionToGround(right, up, out) {
    out.x = right;
    out.z = -up;
    return out;
  },
};

class FakeSurface extends EventTarget {
  getBoundingClientRect() {
    return { left: 0, top: 0, width: 400, height: 800 };
  }
}

function emit(target: EventTarget, type: string, props: object = {}): Event {
  const event = Object.assign(new Event(type, { cancelable: true }), props);
  target.dispatchEvent(event);
  return event;
}

function setup(
  touch = false,
  joystickAnchor?: ControlsOptions["joystickAnchor"],
) {
  const keyTarget = new EventTarget();
  const surface = new FakeSurface();
  const onBack = vi.fn();
  const onPause = vi.fn();
  const onRestart = vi.fn();
  const onChoice = vi.fn();
  const controls = new Controls({
    keyTarget,
    surface,
    projector,
    touch,
    onBack,
    onPause,
    onRestart,
    onChoice,
    joystickAnchor,
  });
  const sample = (heroX = 0, heroZ = 0): SimInput => {
    const input = createIdleInput();
    controls.sample(input, heroX, heroZ);
    return input;
  };
  const key = (code: string, props: object = {}) =>
    emit(keyTarget, "keydown", { code, ...props });
  const pointer = (
    type: string,
    pointerType: string,
    pointerId: number,
    clientX: number,
    clientY: number,
  ) => emit(surface, type, { pointerType, pointerId, clientX, clientY });
  return {
    controls,
    keyTarget,
    sample,
    key,
    pointer,
    onBack,
    onPause,
    onRestart,
    onChoice,
  };
}

describe("mute shortcut", () => {
  test("M toggles mute except while typing in a field", () => {
    const keyTarget = new EventTarget();
    const onMute = vi.fn();
    const controls = new Controls({
      keyTarget,
      surface: new FakeSurface(),
      projector,
      touch: false,
      onBack: vi.fn(),
      onPause: vi.fn(),
      onRestart: vi.fn(),
      onMute,
    });
    emit(keyTarget, "keydown", { code: "KeyM" });
    emit(keyTarget, "keydown", { code: "KeyM", repeat: true });
    expect(onMute).toHaveBeenCalledTimes(1);
    const typed = new Event("keydown");
    Object.defineProperties(typed, {
      code: { value: "KeyM" },
      target: {
        value: {
          closest: (selector: string) =>
            selector === "input, select, textarea" ? {} : null,
        },
      },
    });
    keyTarget.dispatchEvent(typed);
    expect(onMute).toHaveBeenCalledTimes(1);
    controls.dispose();
  });
});

describe("input vector math", () => {
  test("keyboard diagonals are normalized and opposites cancel", () => {
    const out = { right: 0, up: 0 };
    keyboardVector(true, false, false, true, out);
    expect(Math.hypot(out.right, out.up)).toBeCloseTo(1);
    expect(keyboardVector(true, true, true, false, out)).toEqual({
      right: -1,
      up: 0,
    });
  });

  test("the joystick has a dead zone, a unit limit and an upward y", () => {
    const out = { right: 0, up: 0 };
    expect(joystickVector(100, 100, 104, 100, 50, 0.15, out)).toEqual({
      right: 0,
      up: 0,
    });
    joystickVector(100, 100, 100, -400, 50, 0.15, out);
    expect(out.right).toBeCloseTo(0);
    expect(out.up).toBeCloseTo(1);
    joystickVector(100, 100, 128.75, 100, 50, 0.15, out);
    expect(out.right).toBeCloseTo(0.5);
  });
});

describe("keyboard controls", () => {
  test("WASD and arrows move until released or the window blurs", () => {
    const { keyTarget, sample, key } = setup();
    key("KeyW");
    key("ArrowRight");
    const moving = sample();
    expect(moving.moveX).toBeCloseTo(Math.SQRT1_2);
    expect(moving.moveZ).toBeCloseTo(-Math.SQRT1_2);
    emit(keyTarget, "keyup", { code: "KeyW" });
    expect(sample().moveX).toBe(1);
    emit(keyTarget, "blur");
    expect(sample().moveX).toBe(0);
  });

  test("shortcuts ignore key repeat and browser modifier chords", () => {
    const { controls, key, onBack, onPause, onRestart } = setup();
    key("Escape");
    key("KeyP", { repeat: true });
    key("KeyR", { ctrlKey: true });
    expect(onBack).toHaveBeenCalledTimes(1);
    expect(onPause).not.toHaveBeenCalled();
    expect(onRestart).not.toHaveBeenCalled();
    key("KeyP");
    expect(onPause).toHaveBeenCalledTimes(1);
    expect(onBack).toHaveBeenCalledTimes(1);
    key("KeyR");
    expect(onRestart).toHaveBeenCalledTimes(1);
    expect(key("KeyT").defaultPrevented).toBe(true);
    expect(controls.autoAim).toBe(true);
  });

  test("leaves Tab to the browser and lets focused controls keep keys", () => {
    const { controls, key, keyTarget, onPause, onRestart, onBack } = setup();
    expect(key("Tab").defaultPrevented).toBe(false);
    expect(key("Tab", { shiftKey: true }).defaultPrevented).toBe(false);
    expect(controls.autoAim).toBe(false);
    const field = Object.assign(new EventTarget(), {
      closest: (selector: string) => selector.includes("input"),
    });
    for (const code of ["KeyR", "KeyP", "KeyT", "Escape"]) {
      const event = Object.assign(new Event("keydown", { cancelable: true }), {
        code,
      });
      Object.defineProperty(event, "target", { value: field });
      keyTarget.dispatchEvent(event);
    }
    expect(onRestart).not.toHaveBeenCalled();
    expect(onPause).not.toHaveBeenCalled();
    expect(controls.autoAim).toBe(false);
    expect(onBack).toHaveBeenCalledTimes(1);
  });

  test("a dash stays queued until a sim step consumes it", () => {
    const { controls, sample, key } = setup();
    key("Space");
    expect(sample().dash).toBe(true);
    expect(sample().dash).toBe(true);
    controls.consumeActions();
    expect(sample().dash).toBe(false);
  });

  test("menus release held input but keep pause and level-up keys", () => {
    const { controls, sample, key, onBack, onPause, onChoice } = setup();
    key("KeyD");
    key("Space");
    controls.setActive(false);
    expect(sample()).toMatchObject({ moveX: 0, dash: false });
    key("KeyD");
    expect(key("KeyT").defaultPrevented).toBe(false);
    expect(sample()).toMatchObject({ moveX: 0, autoAim: false });
    key("Digit2");
    key("Numpad3");
    key("Escape");
    key("KeyP");
    expect(onChoice.mock.calls).toEqual([[1], [2]]);
    expect(onBack).toHaveBeenCalled();
    expect(onPause).toHaveBeenCalled();
    controls.setActive(true);
    key("KeyD");
    expect(sample().moveX).toBe(1);
  });
});

describe("pointer controls", () => {
  test("desktop aims from the hero to the mouse ground point", () => {
    const { controls, sample, pointer } = setup();
    expect(controls.autoAim).toBe(false);
    expect(sample()).toMatchObject({ aimX: 0, aimZ: 0 });
    pointer("pointermove", "mouse", 1, 400, 0);
    expect(sample(10, 20)).toMatchObject({
      autoAim: false,
      aimX: 90,
      aimZ: -120,
    });
    controls.toggleAutoAim();
    expect(sample()).toMatchObject({ autoAim: true, aimX: 0, aimZ: 0 });
  });

  test("touch auto-aims and drags a joystick fixed at the bottom left", () => {
    const { controls, sample, pointer } = setup(true);
    expect(controls.autoAim).toBe(true);
    pointer("pointerdown", "touch", 7, 56, 744);
    pointer("pointerdown", "touch", 8, 300, 600);
    pointer("pointermove", "touch", 8, 390, 600);
    expect(sample().moveX).toBe(0);
    pointer("pointermove", "touch", 7, 400, 744);
    expect(sample().moveX).toBeCloseTo(1);
    pointer("pointerup", "touch", 7, 400, 744);
    expect(sample().moveX).toBe(0);
  });

  test("drags from the injected joystick anchor when there is one", () => {
    const anchor = { x: 100, y: 700, travel: 50 };
    const { sample, pointer } = setup(true, () => anchor);
    pointer("pointerdown", "touch", 7, 100, 700);
    pointer("pointermove", "touch", 7, 125, 700);
    const half = sample().moveX;
    expect(half).toBeGreaterThan(0);
    expect(half).toBeLessThan(1);
    pointer("pointermove", "touch", 7, 150, 700);
    expect(sample().moveX).toBeCloseTo(1);
  });

  test("touches above the lower half do not grab the joystick", () => {
    const { sample, pointer } = setup(true);
    pointer("pointerdown", "touch", 7, 100, 200);
    pointer("pointermove", "touch", 7, 300, 200);
    expect(sample().moveX).toBe(0);
  });

  test("releasing all input also drops the mouse aim", () => {
    const { keyTarget, sample, pointer } = setup();
    pointer("pointermove", "mouse", 1, 400, 0);
    expect(sample().aimX).not.toBe(0);
    emit(keyTarget, "blur");
    expect(sample()).toMatchObject({ aimX: 0, aimZ: 0 });
  });

  test("dispose detaches every listener", () => {
    const { controls, sample, key, pointer, onBack } = setup();
    key("KeyD");
    controls.dispose();
    expect(sample().moveX).toBe(0);
    key("KeyD");
    key("Escape");
    pointer("pointermove", "mouse", 1, 400, 0);
    expect(sample()).toMatchObject({ moveX: 0, aimX: 0 });
    expect(onBack).not.toHaveBeenCalled();
  });
});
