import type { SimInput } from "../../src/contracts/index.ts";
import { RenderEngine } from "../../src/render/index.ts";
import { GameShell } from "../../src/render/shell.ts";
import type { SaveStore } from "../../src/save/index.ts";
import type { AppVm } from "../../src/view-models/app/appModel.ts";

export const FRAME_MS = 1000 / 60;

export interface HeadlessOptions {
  readonly store: SaveStore;
  readonly sample: (input: SimInput, shell: GameShell) => void;
  readonly nextSeed?: () => number;
}

export function createHeadlessShell(options: HeadlessOptions) {
  let pending: (nowMs: number) => void = () => {};
  let latest: Readonly<AppVm> | undefined;
  let nowMs = 0;
  let steps = 0;
  const engine = new RenderEngine();
  const shell: GameShell = new GameShell({
    engine,
    controls: {
      autoAim: true,
      applyAutoAim: () => {},
      sample: (input) => options.sample(input, shell),
      consumeActions: () => {},
      setActive: () => {},
      dispose: () => {},
    },
    ui: {
      update: (vm) => {
        latest = vm;
      },
      dispose: () => {},
    },
    store: options.store,
    touch: false,
    nextSeed: options.nextSeed,
    scheduler: {
      request: (frame) => {
        pending = frame;
        return 1;
      },
      cancel: () => {},
    },
  });
  shell.probe = {
    beforeStep: () => {
      steps += 1;
    },
    beforeRender: () => {},
  };
  shell.start();
  return {
    shell,
    engine,
    vm: () => latest!,
    frame(gapMs = FRAME_MS): number {
      const before = steps;
      nowMs += gapMs;
      pending(nowMs);
      return steps - before;
    },
  };
}
