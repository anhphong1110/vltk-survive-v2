import type { BufferAttribute } from "three";
import { describe, expect, test, vi } from "vitest";
import {
  createWorldSnapshot,
  MAX_ACTIVE_ENEMIES,
  SU_PER_WORLD_UNIT,
  TELEGRAPH_KINDS,
} from "../../src/contracts/index.ts";
import { listenForToggle } from "../../src/debug/hotkey.ts";
import { OverlayLayer } from "../../src/debug/overlay/overlayLayer.ts";
import { SandboxController } from "../../src/debug/sandboxController.ts";
import { RenderEngine } from "../../src/render/index.ts";
import { GameShell } from "../../src/render/shell.ts";
import { HERO_RADIUS_SU } from "../../src/sim/systems/heroSystem.ts";
import { createWorstCaseWorld, renderSnapshot } from "./render.fixtures.ts";

const STEP_MS = 1000 / 60;

function createSandbox() {
  let pending: ((nowMs: number) => void) | null = null;
  let nowMs = 0;
  const engine = new RenderEngine();
  const shell = new GameShell({
    engine,
    controls: {
      autoAim: true,
      sample: () => {},
      consumeActions: () => {},
      dispose: () => {},
    },
    hud: { update: () => {}, dispose: () => {} },
    scheduler: {
      request: (frame) => {
        pending = frame;
        return 1;
      },
      cancel: () => {},
    },
  });
  const sandbox = new SandboxController(shell, engine);
  shell.start();
  const run = (frames: number): void => {
    for (let frame = 0; frame < frames; frame += 1) {
      nowMs += STEP_MS;
      pending?.(nowMs);
    }
  };
  return { engine, shell, sandbox, run };
}

function key(code: string, target?: object, init: object = {}): Event {
  const event = new Event("keydown", { cancelable: true });
  Object.defineProperties(event, {
    code: { value: code },
    ...(target && { target: { value: target } }),
  });
  return Object.assign(event, init);
}

describe("hotkey and panel state", () => {
  test("toggles on F9 and backquote but not while typing or repeating", () => {
    const keys = new EventTarget();
    const toggle = vi.fn();
    const unlisten = listenForToggle(keys, toggle);
    keys.dispatchEvent(key("F9"));
    keys.dispatchEvent(key("Backquote"));
    keys.dispatchEvent(key("KeyF"));
    keys.dispatchEvent(key("F9", { closest: () => ({}) }));
    keys.dispatchEvent(key("F9", undefined, { repeat: true }));
    keys.dispatchEvent(key("F9", undefined, { ctrlKey: true }));
    expect(toggle).toHaveBeenCalledTimes(2);
    unlisten();
    keys.dispatchEvent(key("F9"));
    expect(toggle).toHaveBeenCalledTimes(2);
  });

  test("starts closed and inactive, then notifies when toggled", () => {
    const { sandbox } = createSandbox();
    const changed = vi.fn();
    sandbox.onChange = changed;
    expect(sandbox.open).toBe(false);
    expect(sandbox.active).toBe(false);
    sandbox.toggle();
    expect(sandbox.open).toBe(true);
    sandbox.toggle();
    expect(sandbox.active).toBe(false);
    expect(changed).toHaveBeenCalledTimes(2);
  });
});

describe("overlays", () => {
  test("stay hidden and untouched until enabled", () => {
    const layer = new OverlayLayer();
    layer.update(renderSnapshot(createWorstCaseWorld()));
    expect(layer.showHitboxes).toBe(false);
    expect(layer.showTelegraphs).toBe(false);
    expect(layer.hitboxes.batch.segmentCount).toBe(0);
    expect(layer.telegraphs.batch.segmentCount).toBe(0);
  });

  test("reuse their buffers and follow the live entity counts", () => {
    const layer = new OverlayLayer();
    layer.showHitboxes = true;
    layer.showTelegraphs = true;
    const { geometry } = layer.hitboxes.batch.lines;
    const positions = geometry.getAttribute("position") as BufferAttribute;
    const array = positions.array;
    const world = createWorstCaseWorld();
    layer.update(renderSnapshot(world));
    const full = geometry.drawRange.count;
    const capacity = array.length / 3;
    expect(full).toBeLessThanOrEqual(capacity);
    world.enemies.count = 0;
    layer.update(renderSnapshot(world));
    expect(geometry.drawRange.count).toBe(
      full - MAX_ACTIVE_ENEMIES * 24 * 2,
    );
    expect(geometry.getAttribute("position").array).toBe(array);
  });

  test("draws the circle telegraph and its real hit reach", () => {
    const layer = new OverlayLayer();
    layer.showTelegraphs = true;
    const world = createWorldSnapshot();
    world.telegraphs.count = 1;
    world.telegraphs.shapeIndex[0] = TELEGRAPH_KINDS.indexOf("circle");
    world.telegraphs.extentA[0] = 100;
    world.telegraphs.progress[0] = 0.5;
    layer.update(renderSnapshot(world));
    const { array } =
      layer.telegraphs.batch.lines.geometry.getAttribute("position");
    const radii = [0, 1, 2].map(
      (circle) => array[circle * 32 * 6]! * SU_PER_WORLD_UNIT,
    );
    expect(radii[0]).toBeCloseTo(100);
    expect(radii[1]).toBeCloseTo(100 + HERO_RADIUS_SU);
    expect(radii[2]).toBeCloseTo(50);
  });

  test("dispose releases geometry and leaves the scene", () => {
    const { engine, sandbox } = createSandbox();
    const released = vi.fn();
    const { batch } = sandbox.overlays.hitboxes;
    batch.lines.geometry.addEventListener("dispose", released);
    sandbox.dispose();
    expect(released).toHaveBeenCalled();
    expect(engine.scene.getObjectByName("debugOverlays")).toBeUndefined();
  });
});

describe("telemetry", () => {
  test("reports performance, entity counts and hero state", () => {
    const { sandbox, run } = createSandbox();
    run(30);
    const rows = Object.fromEntries(sandbox.telemetry());
    expect(rows["FPS (TB)"]).toBe("60.0");
    expect(rows["Frame p95"]).toBe("16.7 ms");
    expect(Number(rows["Draw calls"])).toBeGreaterThan(0);
    expect(rows["Quái"]).toMatch(new RegExp(`^\\d+/${MAX_ACTIVE_ENEMIES}$`));
    expect(rows["Phái"]).toBe("Huyền Lôi Tông");
    expect(rows["Màn"]).toBe("1/10 (fighting)");
  });
});

describe("wave controls", () => {
  test("jumps to density and boss waves and clamps the range", () => {
    const { shell, sandbox, run } = createSandbox();
    for (const [requested, wave] of [
      [5, 5],
      [10, 10],
      [1, 1],
      [99, 10],
      [-3, 1],
    ] as const) {
      shell.togglePause();
      sandbox.jumpToWave(requested);
      expect(shell.paused).toBe(false);
      expect(sandbox.wave).toBe(wave);
      expect(shell.session.sim.snapshot.tick).toBe(0);
    }
    sandbox.jumpToWave(5);
    run(3);
    const { enemies, hostileKinds, hero } = shell.session.sim.snapshot;
    expect(hostileKinds[enemies.kindIndex[0]!]).toBe("traiChuHacLam");
    expect(hero.level).toBeGreaterThan(1);
  });

  test("clears the current wave, ending in victory on the last one", () => {
    const { shell, sandbox, run } = createSandbox();
    run(3);
    sandbox.clearWave();
    run(3);
    expect(shell.session.phase).toBe("intermission");
    expect(shell.session.enemiesRemaining).toBe(0);
    sandbox.jumpToWave(10);
    sandbox.clearWave();
    run(3);
    expect(shell.session.phase).toBe("victory");
  });

  test("god mode survives lethal hits and drops its shield when off", () => {
    const { shell, sandbox, run } = createSandbox();
    sandbox.jumpToWave(10);
    sandbox.toggleGodMode();
    const { hero } = shell.session.sim.snapshot;
    hero.hp = 1;
    run(600);
    expect(shell.session.phase).not.toBe("defeat");
    expect(hero.hp).toBe(hero.maxHp);
    sandbox.toggleGodMode();
    expect(hero.shield).toBe(0);
  });
});

describe("sect switching", () => {
  test("swaps between both sects on the same wave without crashing", () => {
    const { shell, sandbox, run } = createSandbox();
    sandbox.jumpToWave(5);
    sandbox.switchSect("lietHoa");
    run(120);
    expect(sandbox.sectId).toBe("lietHoa");
    expect(sandbox.wave).toBe(5);
    expect(sandbox.usesFallbackSkills).toBe(true);
    expect(shell.session.sim.snapshot.tick).toBeGreaterThan(0);
    sandbox.switchSect("huyenLoi");
    run(3);
    expect(sandbox.sectId).toBe("huyenLoi");
    expect(sandbox.usesFallbackSkills).toBe(false);
  });
});
