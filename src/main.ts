import { mountDebugSandbox } from "./debug/mountDebugSandbox.tsx";
import { createCanvasRenderEngine } from "./render/platform/canvasEngine.ts";
import { GameShell } from "./render/shell.ts";
import { mountShellHud } from "./ui/hud/ShellHud.tsx";
import { Controls } from "./ui/input/controls.ts";
import { createJoystickView } from "./ui/input/joystickView.ts";

function bootPlayableShell(root: HTMLElement): () => void {
  const canvas = document.createElement("canvas");
  root.replaceChildren(canvas);
  const touch = window.matchMedia("(pointer: coarse)").matches;
  const engine = createCanvasRenderEngine(canvas);
  const joystick = createJoystickView(root);
  const togglePause = (): void => shell.togglePause();
  const restart = (): void => shell.restart();
  const controls = new Controls({
    keyTarget: window,
    surface: canvas,
    projector: engine.isometric,
    touch,
    onPause: togglePause,
    onRestart: restart,
    onJoystick: joystick.render,
  });
  const hud = mountShellHud(root, {
    touch,
    onToggleAutoAim: () => controls.toggleAutoAim(),
    onPause: togglePause,
    onRestart: restart,
    onDash: () => controls.pressDash(),
  });
  const shell = new GameShell({ engine, controls, hud });
  const disposeDebug = mountDebugSandbox(root, shell, engine);
  shell.start();
  return () => {
    disposeDebug();
    shell.dispose();
    joystick.dispose();
    canvas.remove();
  };
}

const root = document.querySelector<HTMLElement>("#app");

if (root) {
  const dispose = bootPlayableShell(root);
  import.meta.hot?.dispose(dispose);
}
