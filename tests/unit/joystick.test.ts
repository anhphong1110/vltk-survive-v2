import { describe, expect, test, vi } from "vitest";
import {
  defaultJoystickAnchor,
  VirtualJoystick,
} from "../../src/ui/input/virtualJoystick.ts";

const PORTRAIT = { left: 0, top: 0, width: 390, height: 844 };
const COMPACT = { left: 0, top: 0, width: 360, height: 320 };

describe("fixed joystick", () => {
  test("anchors 56px from the bottom left with 34px of travel", () => {
    expect(defaultJoystickAnchor(PORTRAIT)).toEqual({
      x: 56,
      y: 788,
      travel: 34,
    });
  });

  test("shrinks to 22px of travel only when short and narrow", () => {
    expect(defaultJoystickAnchor(COMPACT).travel).toBe(22);
    expect(defaultJoystickAnchor({ ...COMPACT, width: 640 }).travel).toBe(34);
    expect(defaultJoystickAnchor({ ...COMPACT, height: 360 }).travel).toBe(34);
  });

  test("ignores 6px of drift and clamps the knob to its travel", () => {
    const onChange = vi.fn();
    const joystick = new VirtualJoystick(onChange);
    const anchor = defaultJoystickAnchor(PORTRAIT);
    joystick.press(1, anchor, anchor.x + 6, anchor.y);
    expect(joystick.vector).toEqual({ right: 0, up: 0 });
    joystick.drag(anchor.x + 20, anchor.y);
    expect(joystick.vector.right).toBeGreaterThan(0);
    joystick.drag(anchor.x + 34, anchor.y);
    expect(joystick.vector.right).toBeCloseTo(1);
    joystick.drag(anchor.x, anchor.y - 300);
    expect(joystick.vector.up).toBeCloseTo(1);
    expect(onChange.mock.lastCall![0]).toMatchObject({
      active: true,
      offsetX: 0,
      offsetY: -34,
    });
    joystick.release();
    expect(onChange.mock.lastCall![0]).toMatchObject({
      active: false,
      offsetX: 0,
      offsetY: 0,
    });
  });
});
