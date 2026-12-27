import { render } from "preact";
import type { BufferAttribute } from "three";
import { describe, expect, test, vi } from "vitest";
import {
  createWorldSnapshot,
  MAX_ACTIVE_ENEMIES,
  SECT_SPECS,
  SU_PER_WORLD_UNIT,
  TELEGRAPH_KINDS,
} from "../../src/contracts/index.ts";
import { listenForToggle } from "../../src/debug/hotkey.ts";
import { mountDebugSandbox } from "../../src/debug/mountDebugSandbox.tsx";
import { OverlayLayer } from "../../src/debug/overlay/overlayLayer.ts";
import { SandboxController } from "../../src/debug/sandboxController.ts";
import { RenderEngine } from "../../src/render/index.ts";
import { GameShell } from "../../src/render/shell.ts";
import { MemoryStorageAdapter, createSaveStore } from "../../src/save/index.ts";
import { HERO_RADIUS_SU } from "../../src/sim/systems/heroSystem.ts";
import { createWorstCaseWorld, renderSnapshot } from "./render.fixtures.ts";

vi.mock("preact", async (original) => ({
  ...(await original<typeof import("preact")>()),
  render: vi.fn(),
}));

type TelegraphShapeName = (typeof TELEGRAPH_KINDS)[number];

const STEP_MS = 1000 / 60;

function createSandbox() {
  let pending: ((nowMs: number) => void) | null = null;
  let nowMs = 0;
  const engine = new RenderEngine();
  const store = createSaveStore(new MemoryStorageAdapter());
  const shell = new GameShell({
    engine,
    controls: {
      autoAim: true,
      applyAutoAim: () => {},
      sample: () => {},
      consumeActions: () => {},
      setActive: () => {},
      dispose: () => {},
    },
    ui: { update: () => {}, dispose: () => {} },
    store,
    touch: false,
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
  shell.dispatch({ type: "newRun" });
  shell.dispatch({ type: "chooseSect", sectId: "huyenLoi" });
  const resolveLevelUps = (): void => {
    while (shell.session.phase === "levelUp") {
      shell.dispatch({ type: "chooseLevelUp", index: 0 });
    }
  };
  const run = (frames: number): void => {
    for (let frame = 0; frame < frames; frame += 1) {
      resolveLevelUps();
      nowMs += STEP_MS;
      pending?.(nowMs);
    }
    resolveLevelUps();
  };
  return { engine, store, shell, sandbox, run };
}

function restartRun(shell: GameShell): void {
  shell.dispatch({ type: "restart" });
  shell.dispatch({ type: "confirm" });
  shell.dispatch({ type: "chooseSect", sectId: "huyenLoi" });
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
    keys.dispatchEvent(key("Backquote", undefined, { shiftKey: true }));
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

function telegraphSegments(shape: TelegraphShapeName, strikes: number) {
  const layer = new OverlayLayer();
  layer.showTelegraphs = true;
  const world = createWorldSnapshot();
  world.telegraphs.count = 1;
  world.telegraphs.shapeIndex[0] = TELEGRAPH_KINDS.indexOf(shape);
  world.telegraphs.strikes[0] = strikes;
  world.telegraphs.extentA[0] = 100;
  world.telegraphs.extentB[0] = 1;
  layer.update(renderSnapshot(world));
  return layer.telegraphs.batch.segmentCount;
}

describe("overlays", () => {
  test.each([
    ["circle", 32 * 2, 32],
    ["ring", 32 * 3, 32 * 2],
    ["cone", 34 * 2, 34],
    ["line", 4 * 2, 4],
  ] as const)(
    "draws %s hit reach only for striking telegraphs",
    (shape, silent, reach) => {
      expect(telegraphSegments(shape, 0)).toBe(silent);
      expect(telegraphSegments(shape, 1)).toBe(silent + reach);
    },
  );

  test("skips passive carriers in the hitbox overlay", () => {
    const layer = new OverlayLayer();
    layer.showHitboxes = true;
    const world = createWorldSnapshot();
    layer.update(renderSnapshot(world));
    const bare = layer.hitboxes.batch.segmentCount;
    world.projectiles.count = 2;
    world.projectiles.passive[0] = 1;
    layer.update(renderSnapshot(world));
    expect(layer.hitboxes.batch.segmentCount).toBe(bare + 24);
  });

  test("costs no draw call while empty and uploads only what it drew", () => {
    const layer = new OverlayLayer();
    layer.showTelegraphs = true;
    const { lines } = layer.telegraphs.batch;
    const positions = lines.geometry.getAttribute(
      "position",
    ) as BufferAttribute;
    const world = createWorldSnapshot();
    layer.update(renderSnapshot(world));
    expect(lines.visible).toBe(false);
    expect(positions.updateRanges).toEqual([]);
    world.telegraphs.count = 1;
    world.telegraphs.extentA[0] = 100;
    layer.update(renderSnapshot(world));
    layer.update(renderSnapshot(world));
    expect(lines.visible).toBe(true);
    expect(positions.updateRanges).toEqual([
      { start: 0, count: lines.geometry.drawRange.count * 3 },
    ]);
  });

  test("are allocated on first toggle only", () => {
    const { engine, sandbox, run } = createSandbox();
    run(3);
    expect(sandbox.overlays).toBeNull();
    expect(engine.scene.getObjectByName("debugOverlays")).toBeUndefined();
    sandbox.toggleHitboxes();
    const layer = sandbox.overlays;
    sandbox.toggleTelegraphs();
    expect(sandbox.overlays).toBe(layer);
    expect(engine.scene.getObjectByName("debugOverlays")).toBe(layer?.group);
  });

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
    world.telegraphs.strikes[0] = 1;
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
    sandbox.toggleHitboxes();
    const { batch } = sandbox.overlays!.hitboxes;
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
    expect(rows["Draw calls"]).toMatch(/^[1-9]\d* \(\+0 dbg\)$/);
    expect(rows["Quái"]).toMatch(new RegExp(`^\\d+/${MAX_ACTIVE_ENEMIES}$`));
    expect(rows["Phái"]).toBe("Huyền Lôi Tông");
    expect(rows["Màn"]).toBe("1/30 (fighting)");
  });
});

describe("wave controls", () => {
  test("jumps to density and boss waves and clamps the range", () => {
    const { shell, sandbox, run } = createSandbox();
    for (const [requested, wave] of [
      [5, 5],
      [10, 10],
      [1, 1],
      [99, 30],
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
    sandbox.jumpToWave(30);
    sandbox.clearWave();
    run(3);
    expect(shell.session.phase).toBe("victory");
  });

  test("god mode survives lethal hits and restores the shield when off", () => {
    const { shell, sandbox, run } = createSandbox();
    sandbox.jumpToWave(10);
    const { hero } = shell.session.sim.snapshot;
    hero.shield = 25;
    sandbox.toggleGodMode();
    hero.hp = 1;
    run(600);
    expect(shell.session.phase).not.toBe("defeat");
    expect(hero.hp).toBe(hero.maxHp);
    sandbox.toggleGodMode();
    expect(hero.shield).toBe(25);
  });

  test("god mode and healing do nothing after defeat", () => {
    const { shell, sandbox, run } = createSandbox();
    const { hero } = shell.session.sim.snapshot;
    for (let frame = 0; frame < 7200; frame += 60) {
      if (shell.session.phase === "defeat") break;
      hero.hp = Math.min(hero.hp, 1);
      run(60);
    }
    expect(shell.session.phase).toBe("defeat");
    const { hp, shield } = hero;
    sandbox.setGodMode(true);
    sandbox.healHero();
    expect(sandbox.godMode).toBe(false);
    expect([hero.hp, hero.shield]).toEqual([hp, shield]);
    expect(shell.session.sandboxMode).toBe(false);
  });

  test.each([
    ["wave jump", (sandbox: SandboxController) => sandbox.jumpToWave(2)],
    ["god mode", (sandbox: SandboxController) => sandbox.setGodMode(true)],
    ["heal", (sandbox: SandboxController) => sandbox.healHero()],
    ["clear wave", (sandbox: SandboxController) => sandbox.clearWave()],
  ])("%s marks the session as sandbox until restart", (_name, cheat) => {
    const { shell, sandbox } = createSandbox();
    expect(shell.session.sandboxMode).toBe(false);
    cheat(sandbox);
    expect(shell.session.sandboxMode).toBe(true);
    restartRun(shell);
    expect(shell.session.sandboxMode).toBe(false);
  });

  test("never overwrite the saved run or record unlocks", () => {
    const { shell, store, sandbox, run } = createSandbox();
    const saved = store.load("runInProgress").data;
    const meta = store.load("meta").data;
    expect(saved).not.toBeNull();
    sandbox.jumpToWave(30);
    sandbox.clearWave();
    run(3);
    expect(shell.model.flow.screen).toBe("results");
    expect(store.load("runInProgress").data).toEqual(saved);
    expect(store.load("meta").data).toEqual(meta);
    shell.dispatch({ type: "restart" });
    expect(shell.model.flow.confirm).toBe("replaceRun");
  });
});

describe("mounting", () => {
  test("shows the badge for ?debug and cleans up on unmount", () => {
    const container = { className: "", remove: vi.fn() };
    const parent = { append: vi.fn() };
    const keys = Object.assign(new EventTarget(), {
      location: { search: "?debug=1" },
    });
    const removed = vi.spyOn(keys, "removeEventListener");
    vi.stubGlobal("window", keys);
    vi.stubGlobal("document", { createElement: () => container });
    const { engine, shell } = createSandbox();

    const unmount = mountDebugSandbox(
      parent as unknown as HTMLElement,
      shell,
      engine,
    );
    expect(parent.append).toHaveBeenCalledWith(container);
    expect(render).toHaveBeenCalledTimes(1);
    unmount();

    expect(removed).toHaveBeenCalledWith("keydown", expect.any(Function));
    expect(render).toHaveBeenLastCalledWith(null, container);
    expect(container.remove).toHaveBeenCalled();
    expect(shell.probe).toBeNull();
    vi.unstubAllGlobals();
  });
});

describe("sect switching", () => {
  test("swaps between both sects on the same wave with their own skills", () => {
    const { shell, sandbox, run } = createSandbox();
    sandbox.jumpToWave(5);
    sandbox.switchSect("lietHoa");
    run(120);
    expect(sandbox.sectId).toBe("lietHoa");
    expect(sandbox.wave).toBe(5);
    const { activeSkills } = shell.session.run.hero;
    expect(SECT_SPECS.lietHoa.activeSkills).toEqual(
      expect.arrayContaining(activeSkills.map((skill) => skill.skillId)),
    );
    expect(shell.session.sim.snapshot.tick).toBeGreaterThan(0);
    sandbox.switchSect("huyenLoi");
    run(3);
    expect(sandbox.sectId).toBe("huyenLoi");
  });
});
