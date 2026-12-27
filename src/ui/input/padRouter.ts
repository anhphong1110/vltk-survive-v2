import { PAD, type GamepadInput, type NavDirection } from "./gamepad.ts";

export interface MenuPort {
  move(direction: NavDirection): void;
  confirm(): void;
  cancel(): void;
  secondary(): void;
  switchTab(step: 1 | -1): void;
}

export interface GameplayPort {
  dash(): void;
  buff(slot: 0 | 1): void;
  toggleAutoAim(): void;
  pause(): void;
}

export interface MenuActions {
  readonly menu: MenuPort | undefined;
  inventory(): void;
  pause(): void;
}

type Binding<T> = readonly [button: number, run: (port: T) => void];

const GAMEPLAY_BINDINGS: readonly Binding<GameplayPort>[] = [
  [PAD.a, (port) => port.dash()],
  [PAD.rb, (port) => port.dash()],
  [PAD.x, (port) => port.buff(0)],
  [PAD.lb, (port) => port.buff(0)],
  [PAD.y, (port) => port.buff(1)],
  [PAD.lt, (port) => port.buff(1)],
  [PAD.select, (port) => port.toggleAutoAim()],
  [PAD.r3, (port) => port.toggleAutoAim()],
  [PAD.start, (port) => port.pause()],
];

const MENU_BINDINGS: readonly Binding<MenuActions>[] = [
  [PAD.a, ({ menu }) => menu?.confirm()],
  [PAD.b, ({ menu }) => menu?.cancel()],
  [PAD.x, ({ menu }) => menu?.secondary()],
  [PAD.y, (actions) => actions.inventory()],
  [PAD.lb, ({ menu }) => menu?.switchTab(-1)],
  [PAD.rb, ({ menu }) => menu?.switchTab(1)],
  [PAD.start, (actions) => actions.pause()],
];

function run<T>(
  pad: GamepadInput,
  bindings: readonly Binding<T>[],
  port: T,
): void {
  for (const [button, action] of bindings) {
    if (pad.justPressed(button)) action(port);
  }
}

export function routeGameplay(pad: GamepadInput, port: GameplayPort): void {
  run(pad, GAMEPLAY_BINDINGS, port);
}

export function routeMenu(pad: GamepadInput, actions: MenuActions): void {
  if (pad.nav) actions.menu?.move(pad.nav);
  run(pad, MENU_BINDINGS, actions);
}
