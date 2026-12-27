import { readFileSync } from "node:fs";
import { describe, expect, test, vi } from "vitest";
import { SAVE_KEYS } from "../../../src/contracts/index.ts";
import { WaveSession } from "../../../src/render/loop/waveSession.ts";
import {
  MemoryStorageAdapter,
  createSaveStore,
  defaultSettings,
} from "../../../src/save/index.ts";
import {
  createGameContent,
  createSimulatedGear,
} from "../../../src/sim/index.ts";
import { moveVerticalFocus } from "../../../src/ui/components/arrowNav.ts";
import { CREDIT_SECTIONS } from "../../../src/ui/screens/credits.ts";
import { AppModel } from "../../../src/view-models/app/appModel.ts";
import { flowAt, nextFlow } from "../../../src/view-models/app/screenFlow.ts";

const LEGACY = {
  masterVolume: 0.35,
  musicVolume: 0.2,
  sfxVolume: 0.9,
  graphicsQuality: "low",
  autoAim: false,
  screenShake: false,
};

function storageWith(data: object): MemoryStorageAdapter {
  const storage = new MemoryStorageAdapter();
  storage.setItem(
    SAVE_KEYS.settings,
    JSON.stringify({ schemaVersion: 1, data }),
  );
  return storage;
}

function loadSettings(data: object) {
  return createSaveStore(storageWith(data)).load("settings").data;
}

function createModel(storage = new MemoryStorageAdapter()) {
  const session = new WaveSession(
    1,
    createSimulatedGear(createGameContent()),
  );
  const model = new AppModel({
    session,
    store: createSaveStore(storage),
    touch: false,
    nextSeed: () => 11,
    applyAutoAim: () => {},
  });
  return { model, vm: () => model.view({ fps: 60, drawCalls: 0 } as never) };
}

describe("muted setting", () => {
  test("a v1 save without it keeps every saved value", () => {
    expect(loadSettings(LEGACY)).toEqual(LEGACY);
  });

  test("repairing a damaged save keeps or defaults it", () => {
    expect(loadSettings({ ...LEGACY, muted: true, sfxVolume: 9 })).toEqual({
      ...LEGACY,
      muted: true,
      sfxVolume: defaultSettings().sfxVolume,
    });
    expect(loadSettings({ ...LEGACY, muted: "yes" })).toEqual({
      ...LEGACY,
      muted: false,
    });
  });

  test("toggling persists without touching the volumes", () => {
    const storage = storageWith(LEGACY);
    const { model } = createModel(storage);
    model.dispatch({ type: "toggleMute" });
    expect(createModel(storage).model.settings).toEqual({
      ...LEGACY,
      muted: true,
    });
    model.dispatch({ type: "toggleMute" });
    expect(model.settings.muted).toBe(false);
  });

  test("audio defaults restore volumes and unmute only", () => {
    const { model } = createModel(storageWith({ ...LEGACY, muted: true }));
    model.dispatch({ type: "resetAudio" });
    const { masterVolume, musicVolume, sfxVolume } = defaultSettings();
    expect(model.settings).toEqual({
      ...LEGACY,
      masterVolume,
      musicVolume,
      sfxVolume,
      muted: false,
    });
  });
});

describe("credits navigation", () => {
  test("opens from the title and returns to it", () => {
    const { model, vm } = createModel();
    model.dispatch({ type: "openCredits" });
    expect(vm().credits).toBe(true);
    model.dispatch({ type: "back" });
    expect(vm().credits).toBe(false);
    expect(model.flow.screen).toBe("title");
  });

  test.each([
    ["title settings", nextFlow(flowAt("title"), { type: "openSettings" })],
    [
      "paused settings",
      nextFlow(nextFlow(flowAt("run"), { type: "pause" }), {
        type: "openSettings",
      }),
    ],
  ])("returns to %s", (_, source) => {
    const credits = nextFlow(source, { type: "openCredits" });
    expect(credits.credits).toBe(true);
    expect(nextFlow(credits, { type: "back" })).toEqual(source);
  });

  test("stays closed during combat", () => {
    const run = flowAt("run");
    expect(nextFlow(run, { type: "openCredits" })).toBe(run);
  });

  test("lists what the provenance registry records", () => {
    const registry = readFileSync(
      "assets-provenance/ASSETS-LICENSES.md",
      "utf8",
    );
    const credits = CREDIT_SECTIONS.flatMap(({ entries }) => entries);
    for (const { title, author, license, source } of credits) {
      expect(registry).toContain(
        `| ${title} | ${author} | ${license} | \`${source}\` |`,
      );
    }
    const assetRows = registry
      .split("\n")
      .filter((line) => line.startsWith("|") && !/^\| (Title|---) /.test(line));
    expect(assetRows).toHaveLength(credits.length);
  });
});

function settingsKey(code: string, tagName: string) {
  const items = [0, 1, 2].map(() => {
    const item = {
      tagName,
      focus: vi.fn(),
      contains: (target: unknown) => target === item,
    };
    return item;
  });
  const preventDefault = vi.fn();
  const event = {
    code,
    repeat: false,
    preventDefault,
    target: items[0],
    currentTarget: { querySelectorAll: () => items },
  };
  moveVerticalFocus(event as unknown as KeyboardEvent, "input");
  return {
    focused: items.map((item) => item.focus.mock.calls.length),
    consumed: preventDefault.mock.calls.length > 0,
  };
}

describe("settings keyboard navigation", () => {
  test.each(["INPUT", "BUTTON"])("Up and Down move between %s", (tag) => {
    expect(settingsKey("ArrowDown", tag)).toEqual({
      focused: [0, 1, 0],
      consumed: true,
    });
    expect(settingsKey("ArrowUp", tag)).toEqual({
      focused: [0, 0, 1],
      consumed: true,
    });
  });

  test.each([
    ["ArrowUp", "SELECT"],
    ["ArrowDown", "SELECT"],
    ["ArrowLeft", "INPUT"],
    ["ArrowRight", "INPUT"],
    ["Home", "INPUT"],
    ["End", "INPUT"],
  ])("leaves %s on %s to the control", (code, tag) => {
    expect(settingsKey(code, tag)).toEqual({
      focused: [0, 0, 0],
      consumed: false,
    });
  });
});
