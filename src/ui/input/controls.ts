import type { SimInput } from "../../contracts/sim.ts";
import type { GamepadInput } from "./gamepad.ts";
import {
  clientToNdc,
  keyboardVector,
  type ScreenVector,
  type SurfaceRect,
} from "./inputMath.ts";
import {
  routeGameplay,
  routeMenu,
  type GameplayPort,
  type MenuActions,
  type MenuPort,
} from "./padRouter.ts";
import {
  defaultJoystickAnchor,
  VirtualJoystick,
  type JoystickAnchor,
  type JoystickState,
} from "./virtualJoystick.ts";

export type InputMode = "gamepad" | "keyboard" | "touch";

export interface GroundVector {
  x: number;
  z: number;
}

export interface GroundProjector {
  screenToGround(ndcX: number, ndcY: number, out: GroundVector): GroundVector;
  screenDirectionToGround(
    right: number,
    up: number,
    out: GroundVector,
  ): GroundVector;
}

export interface PointerSurface extends EventTarget {
  getBoundingClientRect(): SurfaceRect;
  setPointerCapture?(pointerId: number): void;
}

export interface ControlsOptions {
  readonly keyTarget: EventTarget;
  readonly surface: PointerSurface;
  readonly projector: GroundProjector;
  readonly touch: boolean;
  readonly onBack: () => void;
  readonly onPause: () => void;
  readonly onRestart: () => void;
  readonly onInventory?: () => void;
  readonly onMute?: () => void;
  readonly onChoice?: (index: number) => void;
  readonly onJoystick?: (state: Readonly<JoystickState>) => void;
  readonly joystickAnchor?: () => JoystickAnchor | null;
  readonly gamepad?: GamepadInput;
  readonly menu?: MenuPort;
  readonly onInputMode?: (mode: InputMode) => void;
}

const MOVE_UP = ["KeyW", "ArrowUp"] as const;
const MOVE_DOWN = ["KeyS", "ArrowDown"] as const;
const MOVE_LEFT = ["KeyA", "ArrowLeft"] as const;
const MOVE_RIGHT = ["KeyD", "ArrowRight"] as const;
const MOVE_CODES: ReadonlySet<string> = new Set([
  ...MOVE_UP,
  ...MOVE_DOWN,
  ...MOVE_LEFT,
  ...MOVE_RIGHT,
]);
const BUTTON_CODES: ReadonlySet<string> = new Set(["Space", "Enter"]);
const CHOICE_CODES = [
  ["Digit1", "Numpad1"],
  ["Digit2", "Numpad2"],
  ["Digit3", "Numpad3"],
] as const;
const MENU_CODES: ReadonlySet<string> = new Set([
  "Escape",
  "KeyP",
  "KeyR",
  "KeyI",
  "KeyM",
  ...CHOICE_CODES.flat(),
]);

function targetsButton(event: KeyboardEvent): boolean {
  const target = event.target as { closest?(selector: string): unknown } | null;
  if (event.code !== "Escape" && target?.closest?.("input, select, textarea")) {
    return true;
  }
  return BUTTON_CODES.has(event.code) && Boolean(target?.closest?.("button"));
}

function inJoystickZone(event: PointerEvent, rect: SurfaceRect): boolean {
  return (
    event.clientX - rect.left < rect.width / 2 &&
    event.clientY - rect.top >= rect.height / 2
  );
}

export class Controls {
  autoAim: boolean;
  inputMode: InputMode;
  private gamepadAutoAim = true;
  private deviceAutoAim: boolean;
  private synthesizing = false;
  private readonly gameplayPort: GameplayPort;
  private readonly menuActions: MenuActions;
  private readonly held = new Set<string>();
  private readonly joystick: VirtualJoystick;
  private readonly listeners = new AbortController();
  private readonly actions: ReadonlyMap<string, () => void>;
  private readonly keyMove: ScreenVector = { right: 0, up: 0 };
  private readonly pointerNdc: ScreenVector = { right: 0, up: 0 };
  private readonly ground: GroundVector = { x: 0, z: 0 };
  private aiming = false;
  private aimTouchId: number | null = null;
  private dashQueued = false;
  private buff0Queued = false;
  private buff1Queued = false;
  private active = true;

  constructor(private readonly options: ControlsOptions) {
    this.autoAim = options.touch;
    this.deviceAutoAim = options.touch;
    this.inputMode = options.touch ? "touch" : "keyboard";
    this.joystick = new VirtualJoystick(options.onJoystick);
    this.joystick.setShown(options.touch);
    this.gameplayPort = {
      dash: () => this.pressDash(),
      buff: (slot) => this.pressBuff(slot),
      toggleAutoAim: () => this.toggleAutoAim(),
      pause: () => options.onPause(),
    };
    this.menuActions = {
      menu: options.menu && this.syntheticMenu(options.menu),
      inventory: () => options.onInventory?.(),
      pause: () => options.onPause(),
    };
    this.actions = new Map<string, () => void>([
      ["KeyT", () => this.toggleAutoAim()],
      ["Space", () => this.pressDash()],
      ["KeyQ", () => this.pressBuff(0)],
      ["KeyE", () => this.pressBuff(1)],
      ["Escape", options.onBack],
      ["KeyP", options.onPause],
      ["KeyR", options.onRestart],
      ["KeyI", () => options.onInventory?.()],
      ["KeyM", () => options.onMute?.()],
      ...CHOICE_CODES.flatMap((codes, index) =>
        codes.map((code): [string, () => void] => [
          code,
          () => options.onChoice?.(index),
        ]),
      ),
    ]);
    this.listen(options.keyTarget, options.surface);
  }

  setActive(active: boolean): void {
    if (this.active === active) return;
    this.active = active;
    this.showJoystick();
    if (!active) this.releaseAll();
  }

  setInputMode(mode: InputMode): void {
    if (mode === this.inputMode) return;
    const wasGamepad = this.inputMode === "gamepad";
    this.inputMode = mode;
    if (wasGamepad !== (mode === "gamepad")) this.swapAutoAim(wasGamepad);
    this.showJoystick();
    this.options.onInputMode?.(mode);
  }

  applyAutoAim(autoAim: boolean, gamepadAutoAim: boolean): void {
    this.deviceAutoAim = autoAim;
    this.gamepadAutoAim = gamepadAutoAim;
    this.autoAim = this.inputMode === "gamepad" ? gamepadAutoAim : autoAim;
  }

  poll(nowMs: number): void {
    const pad = this.options.gamepad;
    if (!pad?.poll(nowMs)) return;
    if (pad.engaged) this.setInputMode("gamepad");
    if (this.inputMode !== "gamepad") return;
    if (this.active) routeGameplay(pad, this.gameplayPort);
    else routeMenu(pad, this.menuActions);
  }

  rumble(
    settings: { screenShake: boolean; reducedMotion?: boolean },
    nowMs: number,
  ): void {
    if (this.inputMode !== "gamepad") return;
    if (!settings.screenShake || settings.reducedMotion) return;
    this.options.gamepad?.pulse(nowMs);
  }

  pressBuff(slot: 0 | 1): void {
    if (slot === 0) this.buff0Queued = true;
    else this.buff1Queued = true;
  }

  toggleAutoAim(): void {
    this.autoAim = !this.autoAim;
  }

  pressDash(): void {
    this.dashQueued = true;
  }

  sample(input: SimInput, heroX: number, heroZ: number): void {
    this.sampleMovement(input);
    if (this.inputMode === "gamepad" && this.options.gamepad) {
      this.samplePadAim(input, this.options.gamepad);
    } else {
      this.sampleAim(input, heroX, heroZ);
      input.autoAim = this.autoAim;
      input.aimAssist = false;
    }
    input.dash = this.dashQueued;
    input.buffSlot0 = this.buff0Queued;
    input.buffSlot1 = this.buff1Queued;
  }

  consumeActions(): void {
    this.dashQueued = false;
    this.buff0Queued = false;
    this.buff1Queued = false;
  }

  dispose(): void {
    this.listeners.abort();
    this.releaseAll();
  }

  private sampleMovement(input: SimInput): void {
    const move = this.moveVector();
    const ground = this.options.projector.screenDirectionToGround(
      move.right,
      move.up,
      this.ground,
    );
    input.moveX = ground.x;
    input.moveZ = ground.z;
  }

  private moveVector(): ScreenVector {
    const pad = this.options.gamepad;
    if (
      this.inputMode === "gamepad" &&
      pad &&
      (pad.move.right !== 0 || pad.move.up !== 0)
    ) {
      return pad.move;
    }
    if (this.joystick.active) return this.joystick.vector;
    return keyboardVector(
      this.isHeld(MOVE_UP),
      this.isHeld(MOVE_DOWN),
      this.isHeld(MOVE_LEFT),
      this.isHeld(MOVE_RIGHT),
      this.keyMove,
    );
  }

  private samplePadAim(input: SimInput, pad: GamepadInput): void {
    input.autoAim = this.autoAim && !pad.aiming;
    input.aimAssist = pad.aiming;
    const ground = this.options.projector.screenDirectionToGround(
      pad.aim.right,
      pad.aim.up,
      this.ground,
    );
    input.aimX = pad.aiming ? ground.x : 0;
    input.aimZ = pad.aiming ? ground.z : 0;
  }

  private sampleAim(input: SimInput, heroX: number, heroZ: number): void {
    if (this.autoAim || !this.aiming) {
      input.aimX = 0;
      input.aimZ = 0;
      return;
    }
    const { right, up } = this.pointerNdc;
    const ground = this.options.projector.screenToGround(
      right,
      up,
      this.ground,
    );
    input.aimX = ground.x - heroX;
    input.aimZ = ground.z - heroZ;
  }

  private showJoystick(): void {
    const touching = this.options.touch || this.inputMode === "touch";
    this.joystick.setShown(
      this.active && this.inputMode !== "gamepad" && touching,
    );
  }

  private swapAutoAim(leavingGamepad: boolean): void {
    if (leavingGamepad) this.gamepadAutoAim = this.autoAim;
    else this.deviceAutoAim = this.autoAim;
    this.autoAim = leavingGamepad ? this.deviceAutoAim : this.gamepadAutoAim;
  }

  private syntheticMenu(menu: MenuPort): MenuPort {
    return {
      move: (direction) => menu.move(direction),
      confirm: () => menu.confirm(),
      secondary: () => menu.secondary(),
      switchTab: (step) => menu.switchTab(step),
      cancel: () => {
        this.synthesizing = true;
        menu.cancel();
        this.synthesizing = false;
      },
    };
  }

  private isHeld(codes: readonly [string, string]): boolean {
    return this.held.has(codes[0]) || this.held.has(codes[1]);
  }

  private listen(keyTarget: EventTarget, surface: EventTarget): void {
    const options = { signal: this.listeners.signal };
    const on = (
      target: EventTarget,
      type: string,
      handler: (event: Event) => void,
    ): void => target.addEventListener(type, handler, options);
    on(keyTarget, "keydown", (event) => this.keyDown(event as KeyboardEvent));
    on(keyTarget, "keyup", (event) => {
      this.held.delete((event as KeyboardEvent).code);
    });
    on(keyTarget, "blur", () => this.releaseAll());
    keyTarget.addEventListener(
      "pointerdown",
      (event) => {
        if ((event as PointerEvent).pointerType === "touch") {
          this.setInputMode("touch");
        }
      },
      { ...options, capture: true },
    );
    on(surface, "pointerdown", (e) => this.pointerDown(e as PointerEvent));
    on(surface, "pointermove", (e) => this.pointerMove(e as PointerEvent));
    for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) {
      on(surface, type, (e) => this.pointerEnd(e as PointerEvent));
    }
    on(surface, "contextmenu", (event) => event.preventDefault());
  }

  private keyDown(event: KeyboardEvent): void {
    if (!this.synthesizing) this.setInputMode("keyboard");
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (targetsButton(event)) return;
    if (!this.active && !MENU_CODES.has(event.code)) return;
    if (MOVE_CODES.has(event.code)) {
      event.preventDefault();
      this.held.add(event.code);
      return;
    }
    const action = this.actions.get(event.code);
    if (!action) return;
    event.preventDefault();
    if (!event.repeat) action();
  }

  private pointerDown(event: PointerEvent): void {
    event.preventDefault();
    if (!this.active) return;
    const { surface } = this.options;
    const rect = surface.getBoundingClientRect();
    if (event.pointerType !== "mouse") {
      surface.setPointerCapture?.(event.pointerId);
      if (!this.joystick.active && inJoystickZone(event, rect)) {
        this.joystick.press(
          event.pointerId,
          this.options.joystickAnchor?.() ?? defaultJoystickAnchor(rect),
          event.clientX,
          event.clientY,
        );
        return;
      }
      this.aimTouchId = event.pointerId;
    }
    this.aimAt(event, rect);
  }

  private pointerMove(event: PointerEvent): void {
    if (this.joystick.owns(event.pointerId)) {
      this.joystick.drag(event.clientX, event.clientY);
      return;
    }
    const aims =
      event.pointerType === "mouse" || event.pointerId === this.aimTouchId;
    if (aims) {
      this.aimAt(event, this.options.surface.getBoundingClientRect());
    }
  }

  private pointerEnd(event: PointerEvent): void {
    if (this.joystick.owns(event.pointerId)) this.joystick.release();
    if (event.pointerId === this.aimTouchId) {
      this.aimTouchId = null;
      this.aiming = false;
    }
  }

  private aimAt(event: PointerEvent, rect: SurfaceRect): void {
    if (rect.width <= 0 || rect.height <= 0) return;
    clientToNdc(event.clientX, event.clientY, rect, this.pointerNdc);
    this.aiming = true;
  }

  private releaseAll(): void {
    this.held.clear();
    this.joystick.release();
    this.aimTouchId = null;
    this.aiming = false;
    this.consumeActions();
  }
}
