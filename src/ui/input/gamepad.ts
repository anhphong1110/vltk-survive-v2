import { joystickVector, type ScreenVector } from "./inputMath.ts";

export const PAD = {
  a: 0,
  b: 1,
  x: 2,
  y: 3,
  lb: 4,
  rb: 5,
  lt: 6,
  rt: 7,
  select: 8,
  start: 9,
  r3: 11,
  up: 12,
  down: 13,
  left: 14,
  right: 15,
} as const;

export type NavDirection = "up" | "down" | "left" | "right";

export interface PadActuator {
  playEffect?(
    type: "dual-rumble",
    params: {
      duration: number;
      weakMagnitude: number;
      strongMagnitude: number;
    },
  ): Promise<unknown>;
}

export interface PadState {
  readonly buttons: readonly { readonly pressed: boolean }[];
  readonly axes: readonly number[];
  readonly mapping?: string;
  readonly connected?: boolean;
  readonly vibrationActuator?: PadActuator | null;
}

export type PadSource = () => ArrayLike<PadState | null>;

const MOVE_DEADZONE = 0.18;
const AIM_DEADZONE = 0.25;
const NAV_DEADZONE = 0.28;
const ENGAGE_THRESHOLD = 0.3;
const NAV_DELAY_MS = 380;
const NAV_REPEAT_MS = 110;
const PULSE_MS = 40;
const PULSE_GAP_MS = 250;
const BUTTON_COUNT = 17;

function browserPads(): ArrayLike<PadState | null> {
  return navigator.getGamepads?.() ?? [];
}

function dpadDirection(held: Uint8Array): NavDirection | null {
  if (held[PAD.up]) return "up";
  if (held[PAD.down]) return "down";
  if (held[PAD.left]) return "left";
  if (held[PAD.right]) return "right";
  return null;
}

function stickDirection(x: number, y: number): NavDirection | null {
  if (Math.hypot(x, y) <= NAV_DEADZONE) return null;
  if (Math.abs(x) > Math.abs(y)) return x > 0 ? "right" : "left";
  return y > 0 ? "down" : "up";
}

function hasInput(pad: PadState): boolean {
  for (let index = 0; index < pad.buttons.length; index += 1) {
    if (pad.buttons[index]!.pressed) return true;
  }
  for (let index = 0; index < pad.axes.length; index += 1) {
    if (Math.abs(pad.axes[index]!) > ENGAGE_THRESHOLD) return true;
  }
  return false;
}

function padRank(pad: PadState, current: boolean): number {
  return (
    (pad.mapping === "standard" ? 4 : 0) +
    (hasInput(pad) ? 2 : 0) +
    (current ? 1 : 0)
  );
}

export class GamepadInput {
  readonly move: ScreenVector = { right: 0, up: 0 };
  readonly aim: ScreenVector = { right: 0, up: 0 };
  aiming = false;
  engaged = false;
  nav: NavDirection | null = null;
  private readonly held = new Uint8Array(BUTTON_COUNT);
  private readonly edges = new Uint8Array(BUTTON_COUNT);
  private pad: PadState | null = null;
  private padIndex = -1;
  private stickHeld = false;
  private direction: NavDirection | null = null;
  private repeatAtMs = 0;
  private lastPulseMs = Number.NEGATIVE_INFINITY;

  constructor(private readonly source: PadSource = browserPads) {}

  poll(nowMs: number): boolean {
    this.pad = this.preferredPad();
    this.engaged = false;
    const axes = this.pad?.axes;
    this.readButtons();
    this.readSticks(
      axes?.[0] ?? 0,
      axes?.[1] ?? 0,
      axes?.[2] ?? 0,
      axes?.[3] ?? 0,
    );
    this.readNavigation(axes?.[0] ?? 0, axes?.[1] ?? 0, nowMs);
    return this.pad !== null;
  }

  justPressed(button: number): boolean {
    return this.edges[button] === 1;
  }

  pulse(nowMs: number): void {
    if (nowMs - this.lastPulseMs < PULSE_GAP_MS) return;
    this.lastPulseMs = nowMs;
    void this.pad?.vibrationActuator
      ?.playEffect?.("dual-rumble", {
        duration: PULSE_MS,
        weakMagnitude: 0.4,
        strongMagnitude: 0.2,
      })
      ?.catch(() => {});
  }

  private preferredPad(): PadState | null {
    const pads = this.source();
    let best: PadState | null = null;
    let bestIndex = -1;
    let bestRank = -1;
    for (let index = 0; index < pads.length; index += 1) {
      const pad = pads[index];
      if (!pad || pad.connected === false) continue;
      const rank = padRank(pad, index === this.padIndex);
      if (rank <= bestRank) continue;
      best = pad;
      bestIndex = index;
      bestRank = rank;
    }
    this.padIndex = bestIndex;
    return best;
  }

  private readButtons(): void {
    for (let index = 0; index < BUTTON_COUNT; index += 1) {
      const down = this.pad?.buttons[index]?.pressed ? 1 : 0;
      this.edges[index] = down && !this.held[index] ? 1 : 0;
      this.held[index] = down;
      if (this.edges[index]) this.engaged = true;
    }
  }

  private readSticks(lx: number, ly: number, rx: number, ry: number): void {
    const pushed = Math.max(Math.hypot(lx, ly), Math.hypot(rx, ry));
    const stickHeld = pushed > ENGAGE_THRESHOLD;
    if (stickHeld && !this.stickHeld) this.engaged = true;
    this.stickHeld = stickHeld;
    joystickVector(0, 0, lx, ly, 1, MOVE_DEADZONE, this.move);
    this.aiming = Math.hypot(rx, ry) > AIM_DEADZONE;
    this.aim.right = this.aiming ? rx : 0;
    this.aim.up = this.aiming ? -ry : 0;
  }

  private readNavigation(x: number, y: number, nowMs: number): void {
    const direction = dpadDirection(this.held) ?? stickDirection(x, y);
    const changed = direction !== this.direction;
    this.direction = direction;
    this.nav = null;
    if (direction === null || (!changed && nowMs < this.repeatAtMs)) return;
    this.nav = direction;
    this.repeatAtMs = nowMs + (changed ? NAV_DELAY_MS : NAV_REPEAT_MS);
  }
}
