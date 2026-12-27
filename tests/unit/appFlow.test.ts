import { describe, expect, test } from "vitest";
import { SAVE_KEYS } from "../../src/contracts/index.ts";
import { WaveSession } from "../../src/render/loop/waveSession.ts";
import { MemoryStorageAdapter, createSaveStore } from "../../src/save/index.ts";
import {
  createGameContent,
  createSimulatedGear,
} from "../../src/sim/index.ts";
import { AppModel } from "../../src/view-models/app/appModel.ts";
import {
  GameSaves,
  UNUSABLE_SAVE_TEXT,
} from "../../src/view-models/app/gameSaves.ts";
import { levelUpCard, levelUpVm } from "../../src/view-models/journey/levelUpVm.ts";
import {
  flowAt,
  isFlowLive,
  nextFlow,
} from "../../src/view-models/app/screenFlow.ts";
import { sectSelectVm } from "../../src/view-models/app/sectSelectVm.ts";
import { createAutopilot } from "../balance/autopilot.ts";
import { gear, inventoryWith } from "./inventory.fixtures.ts";

const STATS = { autoAim: true, fps: 60, drawCalls: 0 };
const LIMIT = 500_000;
const BAG_SWORD = gear(0, "gear:thietKiem", "kim", "rare");

function createApp(storage = new MemoryStorageAdapter(), touch = false) {
  const session = new WaveSession(
    1,
    createSimulatedGear(createGameContent()),
  );
  const store = createSaveStore(storage);
  const applied: boolean[] = [];
  const model = new AppModel({
    session,
    store,
    touch,
    nextSeed: () => 11,
    applyAutoAim: (autoAim) => applied.push(autoAim),
  });
  return {
    model,
    session,
    store,
    storage,
    applied,
    vm: () => model.view(STATS),
  };
}

type App = ReturnType<typeof createApp>;

function startRun({ model }: App): void {
  model.dispatch({ type: "newRun" });
  model.dispatch({ type: "chooseSect", sectId: "huyenLoi" });
}

function playUntil(app: App, done: () => boolean): void {
  const { model, session } = app;
  const autopilot = createAutopilot("p50", 1);
  for (let tick = 0; tick < LIMIT && !done(); tick += 1) {
    if (session.phase === "levelUp") {
      model.dispatch({ type: "chooseLevelUp", index: 0 });
    } else if (session.phase === "intermission") {
      if (!session.run.canStartNextWave) {
        session.run.autoResolveJourney();
        model.syncRun();
      }
      model.dispatch({ type: "nextWave" });
    } else if (model.simulating) {
      session.step(autopilot(session.sim.snapshot), () => {});
      model.syncRun();
    }
  }
  expect(done()).toBe(true);
}

describe("screen flow", () => {
  test("escape walks settings back to pause and then to the run", () => {
    let flow = nextFlow(flowAt("run"), { type: "back" });
    expect(flow.overlay).toBe("pause");
    expect(isFlowLive(flow)).toBe(false);
    flow = nextFlow(flow, { type: "openSettings" });
    flow = nextFlow(flow, { type: "back" });
    expect(flow.overlay).toBe("pause");
    expect(isFlowLive(nextFlow(flow, { type: "back" }))).toBe(true);
  });

  test("escape cancels a confirmation before anything else", () => {
    const asked = nextFlow(flowAt("run"), {
      type: "ask",
      confirm: "abandon",
    });
    expect(isFlowLive(asked)).toBe(false);
    expect(nextFlow(asked, { type: "back" })).toEqual(flowAt("run"));
  });

  test("P toggles pause during a run and does nothing in menus", () => {
    const paused = nextFlow(flowAt("run"), { type: "togglePause" });
    expect(paused.overlay).toBe("pause");
    expect(nextFlow(paused, { type: "togglePause" })).toEqual(flowAt("run"));
    const sects = flowAt("sectSelect");
    expect(nextFlow(sects, { type: "togglePause" })).toEqual(sects);
  });

  test("goes from pause to the inventory and back without resuming", () => {
    const app = createApp();
    startRun(app);
    app.model.dispatch({ type: "pause" });
    app.model.dispatch({ type: "openInventory" });
    expect(app.vm().overlay).toBe("inventory");
    app.model.dispatch({ type: "togglePause" });
    expect(app.vm().overlay).toBe("inventory");
    expect(app.model.simulating).toBe(false);
    app.model.dispatch({ type: "back" });
    expect(app.vm().overlay).toBe("pause");
    expect(app.model.simulating).toBe(false);
    app.model.dispatch({ type: "back" });
    expect(app.model.simulating).toBe(true);
  });

  test("opens the inventory from the HUD and returns to the run", () => {
    const app = createApp();
    startRun(app);
    app.session.run.inventory = inventoryWith([], [BAG_SWORD]);
    app.model.dispatch({ type: "openInventory" });
    expect(app.vm()).toMatchObject({ overlay: "inventory", pause: null });
    expect(app.vm().inventory?.lockReason).not.toBeNull();
    expect(app.model.simulating).toBe(false);
    app.model.dispatch({ type: "equipGear", instanceId: 0 });
    expect(app.session.run.inventory.equipped.weapon).toBeNull();
    app.model.dispatch({ type: "togglePause" });
    expect(app.vm().overlay).toBe("inventory");
    app.model.dispatch({ type: "back" });
    expect(app.vm().overlay).toBeNull();
    expect(app.model.simulating).toBe(true);
    app.model.dispatch({ type: "toggleInventory" });
    app.model.dispatch({ type: "toggleInventory" });
    expect(app.vm().overlay).toBeNull();
  });

  test("swaps and saves gear from the intermission inventory", () => {
    const app = createApp();
    startRun(app);
    playUntil(app, () => app.session.phase === "intermission");
    app.vm();
    app.session.run.inventory = inventoryWith([], [BAG_SWORD]);
    expect(app.vm().toast?.text).toBe("Nhận Thiết Kiếm");
    app.model.dispatch({ type: "openInventory" });
    expect(app.model.simulating).toBe(false);
    expect(app.vm().inventory?.lockReason).toBeNull();
    app.model.dispatch({ type: "equipGear", instanceId: 0 });
    expect(app.vm().inventory?.slots[0]?.item?.instanceId).toBe(0);
    expect(
      new GameSaves(createSaveStore(app.storage)).loadRun()?.equipped.weapon,
    ).toBe(0);
    app.model.dispatch({ type: "unequipGear", slot: "weapon" });
    expect(app.vm().inventory?.bag).toHaveLength(1);
    app.model.dispatch({ type: "back" });
    expect(app.vm().overlay).toBeNull();
    expect(app.vm().shop).not.toBeNull();
    expect(app.model.simulating).toBe(false);
  });

  test("publishes a combat view only when the hud changed", () => {
    const app = createApp();
    startRun(app);
    expect(app.model.simulating).toBe(true);
    expect(app.model.changedView(STATS)).not.toBeNull();
    expect(app.model.changedView(STATS)).toBeNull();
    const next = app.model.changedView({ ...STATS, autoAim: false });
    expect(next?.hud?.autoAim).toBe(false);
  });

  test("ignores restart while settings are open", () => {
    const app = createApp();
    startRun(app);
    app.model.dispatch({ type: "pause" });
    app.model.dispatch({ type: "openSettings" });
    app.model.dispatch({ type: "restart" });
    expect(app.vm()).toMatchObject({ overlay: "settings", confirm: null });
    app.model.dispatch({ type: "back" });
    app.model.dispatch({ type: "restart" });
    expect(app.vm().confirm).toBe("restart");
  });

  test("returns from title settings and school select to the title", () => {
    const settings = nextFlow(flowAt("title"), { type: "openSettings" });
    expect(settings.screen).toBe("settings");
    expect(nextFlow(settings, { type: "back" }).screen).toBe("title");
    const sects = nextFlow(flowAt("sectSelect"), { type: "back" });
    expect(sects.screen).toBe("title");
  });
});

describe("school select", () => {
  test("shows Liet Hoa locked behind the stage 5 boss", () => {
    const app = createApp();
    app.model.dispatch({ type: "newRun" });
    const [huyenLoi, lietHoa] = app.vm().sects!;
    expect(huyenLoi).toMatchObject({ name: "Huyền Lôi Tông", playable: true });
    expect(lietHoa).toMatchObject({ name: "Liệt Hỏa Đường", playable: false });
    expect(lietHoa!.lockText).toContain("ải 5");
  });

  test("keeps the locked school closed", () => {
    const app = createApp();
    app.model.dispatch({ type: "newRun" });
    app.model.dispatch({ type: "chooseSect", sectId: "lietHoa" });
    expect(app.vm().screen).toBe("sectSelect");
  });

  test("opens the school once the meta save unlocks it", () => {
    const app = createApp();
    const meta = app.store.load("meta").data;
    const unlocked = sectSelectVm({
      ...meta,
      unlockedSects: ["huyenLoi", "lietHoa"],
    });
    expect(unlocked[1]).toMatchObject({ playable: true, lockText: null });
    expect(unlocked[1]!.skills).toHaveLength(6);
  });

  test("unlocks Liet Hoa by clearing stage 5 and plays it", () => {
    const app = createApp();
    startRun(app);
    playUntil(app, () => app.session.wave === 6);
    expect(app.store.load("meta").data.unlockedSects).toEqual([
      "huyenLoi",
      "lietHoa",
    ]);

    app.model.dispatch({ type: "pause" });
    app.model.dispatch({ type: "toTitle" });
    app.model.dispatch({ type: "confirm" });
    app.model.dispatch({ type: "newRun" });
    app.model.dispatch({ type: "confirm" });
    app.model.dispatch({ type: "chooseSect", sectId: "lietHoa" });
    expect(app.session.sectId).toBe("lietHoa");
    expect(app.session.run.hero.activeSkills[0]!.skillId).toBe(
      "hoaTienLienChau",
    );

    app.model.dispatch({ type: "pause" });
    app.model.dispatch({ type: "restart" });
    app.model.dispatch({ type: "confirm" });
    expect(app.session.sectId).toBe("lietHoa");

    const reopened = createApp(app.storage);
    reopened.model.dispatch({ type: "continue" });
    expect(reopened.session.sectId).toBe("lietHoa");
  }, 60_000);
});

describe("level up", () => {
  test("offers cards, pauses the sim and applies the chosen one", () => {
    const app = createApp();
    startRun(app);
    playUntil(app, () => app.session.phase === "levelUp");
    const offer = app.vm().levelUp!;
    expect(offer.cards.length).toBeGreaterThan(0);
    expect(app.model.simulating).toBe(false);
    const pending = app.session.run.pendingLevelUps;
    app.model.dispatch({ type: "chooseLevelUp", index: 7 });
    expect(app.session.run.pendingLevelUps).toBe(pending);
    app.model.dispatch({ type: "pause" });
    app.model.dispatch({ type: "chooseLevelUp", index: 0 });
    expect(app.session.run.pendingLevelUps).toBe(pending);
    expect(app.vm().levelUp).toBeNull();
    app.model.dispatch({ type: "back" });
    app.model.dispatch({ type: "chooseLevelUp", index: 0 });
    expect(app.session.run.pendingLevelUps).toBe(pending - 1);
  });

  test("labels both level 4 variants", () => {
    const app = createApp();
    const { hero } = app.session.run;
    const [skill] = hero.activeSkills;
    const vm = levelUpVm(
      { ...hero, activeSkills: [{ ...skill!, level: 3 }] },
      (["a", "b"] as const).map((letter) => ({
        kind: "variant" as const,
        skillId: skill!.skillId,
        variantId: `${skill!.skillId}-${letter}` as const,
      })),
    );
    expect(vm.title).toBe("Chọn biến thể Lv4");
    expect(vm.cards.map((card) => card.badge)).toEqual([
      "Lv4 · Biến thể A",
      "Lv4 · Biến thể B",
    ]);
  });
});

describe("settings", () => {
  test("defaults auto-aim from the device and persists changes", () => {
    const app = createApp(new MemoryStorageAdapter(), true);
    expect(app.model.settings.autoAim).toBe(true);
    app.model.dispatch({
      type: "changeSettings",
      patch: {
        autoAim: false,
        musicVolume: 0.25,
        screenShake: false,
        showPerf: true,
        graphicsQuality: "low",
      },
    });
    expect(app.applied).toEqual([false]);
    expect(createApp(app.storage, true).model.settings).toMatchObject({
      autoAim: false,
      musicVolume: 0.25,
      screenShake: false,
      showPerf: true,
      graphicsQuality: "low",
    });
  });
});

describe("continue", () => {
  test("is offered only while a run is saved", () => {
    const app = createApp();
    expect(app.vm().savedStage).toBeNull();
    startRun(app);
    expect(createApp(app.storage).vm().savedStage).toBe(1);
  });

  test("replays the saved stage from its starting state", () => {
    const app = createApp();
    startRun(app);
    playUntil(app, () => app.session.wave === 3);
    const saved = app.store.load("runInProgress").data!;
    playUntil(app, () => app.session.sim.snapshot.tick === 120);

    const next = createApp(app.storage);
    next.model.dispatch({ type: "continue" });
    expect(next.vm().screen).toBe("run");
    expect(next.session.wave).toBe(3);
    expect(next.session.run.checkpoint()).toEqual(saved);
  });

  test("asks before a new run replaces the save", () => {
    const app = createApp();
    startRun(app);
    const next = createApp(app.storage);
    next.model.dispatch({ type: "newRun" });
    expect(next.vm()).toMatchObject({
      screen: "title",
      confirm: "replaceRun",
    });
    next.model.dispatch({ type: "confirm" });
    expect(next.vm().screen).toBe("sectSelect");
  });

  test("keeps the save when the run is left for the title", () => {
    const app = createApp();
    startRun(app);
    app.model.dispatch({ type: "toTitle" });
    app.model.dispatch({ type: "confirm" });
    expect(app.vm()).toMatchObject({ screen: "title", savedStage: 1 });
  });

  test("resumes between stages with the next stage labelled", () => {
    const app = createApp();
    startRun(app);
    playUntil(app, () => app.session.phase === "intermission");
    const { wave } = app.session;

    const next = createApp(app.storage);
    expect(next.vm().savedStage).toBe(wave + 1);
    next.model.dispatch({ type: "continue" });
    expect(next.vm()).toMatchObject({
      screen: "run",
      shop: { nextStage: wave + 1 },
      hud: { stage: wave, waveRatio: 1 },
    });
    next.model.dispatch({ type: "nextWave" });
    expect(next.session.wave).toBe(wave + 1);
    expect(next.vm().shop).toBeNull();
  });

  test("resumes with the same pending level-up and saves the pick", () => {
    const app = createApp();
    startRun(app);
    playUntil(app, () => app.session.run.levelUpOffer?.resumePhase === "shop");
    const offer = app.vm().levelUp;

    const next = createApp(app.storage);
    next.model.dispatch({ type: "continue" });
    expect(next.vm().levelUp).toEqual(offer);
    next.model.dispatch({ type: "chooseLevelUp", index: 0 });
    expect(next.store.load("runInProgress").data).toEqual(
      next.session.run.checkpoint(),
    );
  });

  test("explains a corrupted save on the title", () => {
    const storage = new MemoryStorageAdapter();
    storage.setItem(SAVE_KEYS.runInProgress, "{broken");
    expect(createApp(storage).vm()).toMatchObject({
      savedStage: null,
      error: UNUSABLE_SAVE_TEXT,
    });
  });
});

describe("skill texts", () => {
  test("upgrades past level 4 include the variant multiplier", () => {
    const { hero } = createApp().session.run;
    const card = levelUpCard(
      {
        ...hero,
        activeSkills: [
          {
            skillId: "thienTeTanLoi",
            level: 4,
            variantId: "thienTeTanLoi-b",
          },
        ],
      },
      { kind: "upgrade", skillId: "thienTeTanLoi", toLevel: 5 },
    );
    expect(card.name).toBe("Cửu Thiên Đoạn");
    expect(card.details).toEqual([{ text: "Sát thương 253.4 → 296.8" }]);
  });

  test("execute is described as a damage bonus at low health", () => {
    const { hero } = createApp().session.run;
    const card = levelUpCard(hero, {
      kind: "variant",
      variantId: "thienTeTanLoi-b",
    });
    expect(card.details).toContainEqual({
      text: "Sát thương ×1.4 khi máu địch từ 30% trở xuống",
    });
  });
});

describe("thirty-stage loop", () => {
  test("runs from title to victory, unlocks and clears the save", () => {
    const app = createApp();
    startRun(app);
    playUntil(app, () => app.model.flow.screen === "results");
    const { result, savedStage, hud } = app.vm();
    expect(result).toMatchObject({ victory: true, stage: 30 });
    expect(result!.times.stages).toHaveLength(30);
    expect(savedStage).toBeNull();
    expect(hud).toBeNull();
    expect(app.store.load("meta").data).toMatchObject({
      highestBossWaveDefeated: 30,
      unlockedSects: ["huyenLoi", "lietHoa"],
    });
    app.model.dispatch({ type: "restart" });
    expect(app.vm()).toMatchObject({ screen: "run", result: null });
    expect(app.session.wave).toBe(1);
  }, 60_000);

  test("ends on the defeat summary", () => {
    const app = createApp();
    startRun(app);
    const idle = createAutopilot("p50", 1)(app.session.sim.snapshot);
    Object.assign(idle, { moveX: 0, moveZ: 0, dash: false, autoAim: false });
    for (let tick = 0; tick < LIMIT; tick += 1) {
      if (app.model.flow.screen === "results") break;
      if (app.session.phase === "levelUp") {
        app.model.dispatch({ type: "chooseLevelUp", index: 0 });
      } else {
        app.session.step(idle, () => {});
        app.model.syncRun();
      }
    }
    expect(app.vm().result).toMatchObject({ victory: false });
    expect(app.vm().savedStage).toBeNull();
  });
});
