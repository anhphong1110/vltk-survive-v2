import {
  joystickVector,
  type ScreenVector,
  type SurfaceRect,
} from "./inputMath.ts";

export const JOYSTICK_CENTER_PX = 56;
export const JOYSTICK_BASE_PX = 112;
export const JOYSTICK_COMPACT_BASE_PX = 88;
export const JOYSTICK_KNOB_PX = 44;
export const JOYSTICK_DEAD_ZONE_PX = 6;

export interface JoystickAnchor {
  readonly x: number;
  readonly y: number;
  readonly travel: number;
}

export interface JoystickState {
  shown: boolean;
  active: boolean;
  offsetX: number;
  offsetY: number;
}

export function joystickTravel(baseSize: number): number {
  return (baseSize - JOYSTICK_KNOB_PX) / 2;
}

export function defaultJoystickAnchor(rect: SurfaceRect): JoystickAnchor {
  const compact = rect.height < 360 && rect.width < 400;
  const size = compact ? JOYSTICK_COMPACT_BASE_PX : JOYSTICK_BASE_PX;
  return {
    x: rect.left + JOYSTICK_CENTER_PX,
    y: rect.top + rect.height - JOYSTICK_CENTER_PX,
    travel: joystickTravel(size),
  };
}

export class VirtualJoystick {
  readonly vector: ScreenVector = { right: 0, up: 0 };
  private readonly state: JoystickState = {
    shown: false,
    active: false,
    offsetX: 0,
    offsetY: 0,
  };
  private anchor: JoystickAnchor = { x: 0, y: 0, travel: 1 };
  private pointerId: number | null = null;

  constructor(
    private readonly onChange?: (state: Readonly<JoystickState>) => void,
  ) {}

  get active(): boolean {
    return this.pointerId !== null;
  }

  owns(pointerId: number): boolean {
    return this.pointerId === pointerId;
  }

  setShown(shown: boolean): void {
    if (this.state.shown === shown) return;
    this.state.shown = shown;
    this.publish();
  }

  press(
    pointerId: number,
    anchor: JoystickAnchor,
    x: number,
    y: number,
  ): void {
    this.pointerId = pointerId;
    this.anchor = anchor;
    this.drag(x, y);
  }

  drag(x: number, y: number): void {
    const { anchor, state } = this;
    const dx = x - anchor.x;
    const dy = y - anchor.y;
    const reach = Math.hypot(dx, dy);
    const scale = reach > anchor.travel ? anchor.travel / reach : 1;
    state.offsetX = dx * scale;
    state.offsetY = dy * scale;
    joystickVector(
      anchor.x,
      anchor.y,
      x,
      y,
      anchor.travel,
      JOYSTICK_DEAD_ZONE_PX / anchor.travel,
      this.vector,
    );
    state.active = true;
    this.publish();
  }

  release(): void {
    if (this.pointerId === null) return;
    this.pointerId = null;
    this.vector.right = 0;
    this.vector.up = 0;
    this.state.active = false;
    this.state.offsetX = 0;
    this.state.offsetY = 0;
    this.publish();
  }

  private publish(): void {
    this.onChange?.(this.state);
  }
}
