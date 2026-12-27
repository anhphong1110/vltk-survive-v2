import { WebAudioEngine } from "./audio/engine.ts";
import type { StorageAdapter } from "./contracts/storage.ts";
import { mountDebugSandbox } from "./debug/mountDebugSandbox.tsx";
import { createCanvasRenderEngine } from "./render/platform/canvasEngine.ts";
import { GameShell } from "./render/shell.ts";
import { MemoryStorageAdapter } from "./save/memoryStorage.ts";
import { createSaveStore } from "./save/store.ts";
import { bindAutoPause } from "./ui/input/autoPause.ts";
import { Controls } from "./ui/input/controls.ts";
import { createDomMenu } from "./ui/input/domMenu.ts";
import { GamepadInput } from "./ui/input/gamepad.ts";
import { createJoystickView } from "./ui/input/joystickView.ts";
import { mountApp } from "./ui/screens/AppRoot.tsx";

function browserStorage(): StorageAdapter {
  try {
    return window.localStorage;
  } catch {
    return new MemoryStorageAdapter();
  }
}

function randomSeed(): number {
  return crypto.getRandomValues(new Uint32Array(1))[0]!;
}

function bootGame(root: HTMLElement): () => void {
  const canvas = document.createElement("canvas");
  root.replaceChildren(canvas);
  const touch = window.matchMedia("(pointer: coarse)").matches;
  const engine = createCanvasRenderEngine(canvas);
  const joystick = createJoystickView(root);
  const audio = new WebAudioEngine({ gestures: window, page: document });
  const controls = new Controls({
    keyTarget: window,
    surface: canvas,
    projector: engine.isometric,
    touch,
    onBack: () => shell.dispatch({ type: "back" }),
    onPause: () => shell.togglePause(),
    onRestart: () => shell.dispatch({ type: "restart" }),
    onInventory: () => shell.dispatch({ type: "toggleInventory" }),
    onMute: () => shell.dispatch({ type: "toggleMute" }),
    onChoice: (index) => shell.dispatch({ type: "chooseLevelUp", index }),
    onJoystick: joystick.render,
    joystickAnchor: joystick.anchor,
    gamepad: new GamepadInput(),
    menu: createDomMenu(root),
    onInputMode: (mode) => {
      ui.setInputMode(mode);
      shell.refresh();
    },
  });
  const ui = mountApp(
    root,
    {
      dispatch: (action) => shell.dispatch(action),
      toggleAutoAim: () => {
        controls.toggleAutoAim();
        shell.refresh();
      },
      dash: () => controls.pressDash(),
      buff: (slot) => controls.pressBuff(slot),
      testSfx: () => audio.play("uiTest"),
    },
    controls.inputMode,
  );
  const shell = new GameShell({
    engine,
    controls,
    ui,
    store: createSaveStore(browserStorage()),
    touch,
    nextSeed: randomSeed,
    audio,
  });
  const disposeDebug = mountDebugSandbox(root, shell, engine);
  const disposeAutoPause = bindAutoPause({
    page: document,
    view: window,
    gamepadActive: () => controls.inputMode === "gamepad",
    pause: () => shell.dispatch({ type: "pause" }),
  });
  shell.start();
  return () => {
    disposeAutoPause();
    disposeDebug();
    shell.dispose();
    joystick.dispose();
    canvas.remove();
  };
}

const root = document.querySelector<HTMLElement>("#app");

if (root) {
  const dispose = bootGame(root);
  import.meta.hot?.dispose(dispose);
}
