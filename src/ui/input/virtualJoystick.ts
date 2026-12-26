import { joystickVector, type ScreenVector } from "./inputMath.ts";

export const JOYSTICK_RADIUS_PX = 56;
export const JOYSTICK_DEAD_ZONE = 0.15;

export interface JoystickState {
  active: boolean;
  originX: number;
  originY: number;
  knobX: number;
  knobY: number;
}

export class VirtualJoystick {
  readonly vector: ScreenVector = { right: 0, up: 0 };
  private readonly state: JoystickState = {
    active: false,
    originX: 0,
    originY: 0,
    knobX: 0,
    knobY: 0,
  };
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

  press(pointerId: number, x: number, y: number): void {
    this.pointerId = pointerId;
    this.state.originX = x;
    this.state.originY = y;
    this.drag(x, y);
  }

  drag(x: number, y: number): void {
    const { state } = this;
    const dx = x - state.originX;
    const dy = y - state.originY;
    const reach = Math.hypot(dx, dy);
    const scale = reach > JOYSTICK_RADIUS_PX ? JOYSTICK_RADIUS_PX / reach : 1;
    state.knobX = state.originX + dx * scale;
    state.knobY = state.originY + dy * scale;
    joystickVector(
      state.originX,
      state.originY,
      x,
      y,
      JOYSTICK_RADIUS_PX,
      JOYSTICK_DEAD_ZONE,
      this.vector,
    );
    this.publish(true);
  }

  release(): void {
    if (this.pointerId === null) return;
    this.pointerId = null;
    this.vector.right = 0;
    this.vector.up = 0;
    this.publish(false);
  }

  private publish(active: boolean): void {
    this.state.active = active;
    this.onChange?.(this.state);
  }
}
