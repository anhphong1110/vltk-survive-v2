import { describe, expect, test } from "vitest";
import { WaveSession } from "../../src/render/loop/waveSession.ts";
import { createSaveStore, MemoryStorageAdapter } from "../../src/save/index.ts";
import {
  createGameContent,
  createSimulatedGear,
} from "../../src/sim/index.ts";
import type { AppAction } from "../../src/view-models/app/appModel.ts";
import { AppModel } from "../../src/view-models/app/appModel.ts";
import { flowAt, nextFlow } from "../../src/view-models/app/screenFlow.ts";

const STATS = { autoAim: true, fps: 60, drawCalls: 0 };

function createApp() {
  const session = new WaveSession(
    1,
    createSimulatedGear(createGameContent()),
  );
  const model = new AppModel({
    session,
    store: createSaveStore(new MemoryStorageAdapter()),
    touch: false,
    nextSeed: () => 11,
    applyAutoAim: () => {},
  });
  const go = (type: "openCodex" | "openHistory" | "back" | "toTitle") => {
    model.dispatch({ type } as AppAction);
    return model.view(STATS);
  };
  return { model, session, go };
}

describe("codex and history navigation", () => {
  test("returns to the title from both menus", () => {
    const { go } = createApp();
    expect(go("openCodex")).toMatchObject({ screen: "codex", history: null });
    expect(go("back")).toMatchObject({ screen: "title", codex: null });
    expect(go("openHistory").history?.runs).toEqual([]);
    expect(go("back").screen).toBe("title");
  });

  test("returns to the results after browsing from them", () => {
    const { model, session, go } = createApp();
    model.dispatch({ type: "newRun" });
    model.dispatch({ type: "chooseSect", sectId: "huyenLoi" });
    session.run.phase = "gameOver";
    model.syncRun();
    expect(model.view(STATS).screen).toBe("results");
    const codex = go("openCodex");
    expect(codex.codex!.seen).toBeGreaterThan(0);
    expect(go("back").result).not.toBeNull();
    expect(go("openHistory").history!.runs).toHaveLength(1);
    expect(go("back").screen).toBe("results");
    expect(go("toTitle").screen).toBe("title");
  });

  test("switches between codex and history before going back", () => {
    const { go } = createApp();
    go("openCodex");
    const history = go("openHistory");
    expect(history).toMatchObject({ screen: "history", codex: null });
    expect(go("openCodex").screen).toBe("codex");
    expect(go("back").screen).toBe("title");

    const fromResults = nextFlow(flowAt("results"), { type: "openCodex" });
    const switched = nextFlow(fromResults, { type: "openHistory" });
    expect(nextFlow(switched, { type: "back" })).toEqual(flowAt("results"));
  });

  test("cannot open menus during a run", () => {
    const run = flowAt("run");
    expect(nextFlow(run, { type: "openCodex" })).toEqual(run);
  });
});
