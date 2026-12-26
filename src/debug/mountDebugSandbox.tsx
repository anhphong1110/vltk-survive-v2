import { render } from "preact";
import type { RenderEngine } from "../render/engine.ts";
import type { GameShell } from "../render/shell.ts";
import { listenForToggle } from "./hotkey.ts";
import { SandboxController } from "./sandboxController.ts";
import { DebugView } from "./ui/DebugPanel.tsx";

export function mountDebugSandbox(
  parent: HTMLElement,
  shell: GameShell,
  engine: RenderEngine,
): () => void {
  const container = document.createElement("div");
  container.className = "debug-root";
  parent.append(container);
  const sandbox = new SandboxController(shell, engine);
  sandbox.onChange = () =>
    render(<DebugView sandbox={sandbox} />, container);
  const unlisten = listenForToggle(window, () => sandbox.toggle());
  return () => {
    unlisten();
    sandbox.dispose();
    render(null, container);
    container.remove();
  };
}
