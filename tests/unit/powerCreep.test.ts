import { describe, expect, test } from "vitest";
import { SECTS, type CodexSave, type MetaSave } from "../../src/contracts/index.ts";
import { RELIC_SPECS } from "../../src/data/gear/relics.ts";
import { WaveSession } from "../../src/render/loop/waveSession.ts";
import { createSaveStore, MemoryStorageAdapter } from "../../src/save/index.ts";
import {
  createGameContent,
  createSimulatedGear,
} from "../../src/sim/index.ts";
import { AppModel } from "../../src/view-models/appModel.ts";
import { codexVm } from "../../src/view-models/codexVm.ts";
import { storeWith } from "./report.fixtures.ts";

const STATS = { autoAim: true, fps: 60, drawCalls: 0 };

function startWith(store: ReturnType<typeof createSaveStore>) {
  const session = new WaveSession(
    1,
    createSimulatedGear(createGameContent()),
  );
  const model = new AppModel({
    session,
    store,
    touch: false,
    nextSeed: () => 11,
    applyAutoAim: () => {},
  });
  model.dispatch({ type: "newRun" });
  model.dispatch({ type: "chooseSect", sectId: "huyenLoi" });
  return { session, hud: model.view(STATS).hud };
}

function fullCodex(): CodexSave {
  const empty = createSaveStore(new MemoryStorageAdapter());
  const vm = codexVm(
    empty.load("codex").data,
    empty.load("meta").data,
    empty.load("history").data,
  );
  const idsOf = (tabId: string) =>
    vm.tabs
      .find((tab) => tab.id === tabId)!
      .sections.flatMap((section) => section.entries.map((entry) => entry.id));
  return {
    hostiles: idsOf("hostiles"),
    gear: idsOf("gear").filter((id) => id.startsWith("gear:")),
    skills: idsOf("skills"),
    events: idsOf("events").filter((id) => !id.startsWith("relic:")),
  } as CodexSave;
}

describe("zero power creep", () => {
  test("a fully unlocked codex starts exactly like an empty one", () => {
    const unlocked = fullCodex();
    const fullMeta: MetaSave = {
      unlockedSects: [...SECTS],
      unlockedRelics: RELIC_SPECS.map((relic) => relic.id),
      highestBossWaveDefeated: 30,
    };
    const store = storeWith("codex", unlocked);
    store.save("meta", fullMeta);
    expect(store.load("codex").data).toEqual(unlocked);
    const empty = startWith(createSaveStore(new MemoryStorageAdapter()));
    const full = startWith(store);
    expect(full.session.run.checkpoint()).toEqual(
      empty.session.run.checkpoint(),
    );
    expect(full.session.run.goldHeld).toBe(empty.session.run.goldHeld);
    expect(full.session.run.maxHp).toBe(empty.session.run.maxHp);
    expect(full.hud).toEqual(empty.hud);
  });

  test("the codex save carries no stat or gold modifiers", () => {
    const codex = createSaveStore(new MemoryStorageAdapter()).load("codex").data;
    expect(Object.keys(codex).sort()).toEqual([
      "events",
      "gear",
      "hostiles",
      "skills",
    ]);
  });
});
