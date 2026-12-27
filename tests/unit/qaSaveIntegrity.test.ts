import { describe, expect, test } from "vitest";
import {
  SAVE_KEYS,
  SECTS,
  type CodexSave,
  type HistorySave,
  type MetaSave,
  type RunState,
  type SaveDataBySlot,
  type SaveSlot,
  type SettingsSave,
  type SimInput,
} from "../../src/contracts/index.ts";
import { WaveSession } from "../../src/render/loop/waveSession.ts";
import {
  createSaveStore,
  defaultCodex,
  MemoryStorageAdapter,
} from "../../src/save/index.ts";
import { AppModel } from "../../src/view-models/app/appModel.ts";
import { SAVE_ERROR_TEXT } from "../../src/view-models/app/gameSaves.ts";
import { historyEntry, mergeCodex } from "../../src/view-models/app/runRecord.ts";
import { fullyUnlockedStore } from "../balance/powerCreep.ts";
import {
  decide,
  newRun,
  playRun,
  restoreRun,
} from "./qa.harness.ts";

const STATS = { autoAim: true, fps: 60, drawCalls: 0 };
const IDLE_INPUT: SimInput = {
  moveX: 0,
  moveZ: 0,
  aimX: 1,
  aimZ: 0,
  autoAim: true,
  aimAssist: false,
  dash: false,
  buffSlot0: false,
  buffSlot1: false,
};
const SLOTS = Object.keys(SAVE_KEYS) as SaveSlot[];

function playedSamples(): SaveDataBySlot {
  const { run } = playRun(newRun(77, "lietHoa"), 120);
  let midRun = newRun(78, "huyenLoi");
  while (midRun.wave < 12) midRun = decide(midRun, 120);
  return {
    meta: {
      unlockedSects: ["huyenLoi", "lietHoa"],
      unlockedRelics: [],
      highestBossWaveDefeated: 30,
    },
    settings: {
      masterVolume: 0.3,
      musicVolume: 0,
      sfxVolume: 1,
      graphicsQuality: "high",
      autoAim: false,
      gamepadAutoAim: false,
      screenShake: false,
      reducedMotion: true,
      showPerf: true,
      muted: true,
    },
    codex: mergeCodex(defaultCodex(), run),
    history: { runs: [historyEntry(run, 2000), historyEntry(midRun, 1000)] },
    runInProgress: midRun.checkpoint(),
  };
}

const samples = playedSamples();

function envelope(data: unknown, schemaVersion = 1): string {
  return JSON.stringify({ schemaVersion, data });
}

function storageWith(
  data: Partial<Record<SaveSlot, unknown>>,
  schemaVersion = 1,
): MemoryStorageAdapter {
  const storage = new MemoryStorageAdapter();
  for (const [slot, value] of Object.entries(data)) {
    storage.setItem(
      SAVE_KEYS[slot as SaveSlot],
      envelope(value, schemaVersion),
    );
  }
  return storage;
}

function appOn(storage: MemoryStorageAdapter) {
  const session = new WaveSession();
  const model = new AppModel({
    session,
    store: createSaveStore(storage),
    touch: false,
    nextSeed: () => 5,
    applyAutoAim: () => {},
  });
  return { model, session, vm: () => model.view(STATS) };
}

function without<T extends object>(value: T, ...keys: (keyof T)[]): object {
  const copy: Partial<T> = { ...value };
  for (const key of keys) delete copy[key];
  return copy;
}

function legacySettings(settings: SettingsSave): object {
  return without(
    settings,
    "gamepadAutoAim",
    "reducedMotion",
    "showPerf",
    "muted",
  );
}

function legacyWaves(waves: RunState["waveResults"]): object[] {
  return waves.map((wave) => without(wave, "damageTakenBySource", "died"));
}

function legacyHistory({ runs }: HistorySave) {
  return {
    runs: runs.map((entry) => ({
      ...without(entry, "skills"),
      waveResults: legacyWaves(entry.waveResults),
    })),
  };
}

function legacyRun(state: RunState): object {
  const gold: Record<string, number> = { ...state.goldSpentBySink };
  delete gold.event;
  return {
    ...without(
      state,
      "pendingRest",
      "seenEvents",
      "eventLevels",
      "boons",
      "freeUpgrades",
      "encounteredHostiles",
    ),
    goldSpentBySink: gold,
    waveResults: legacyWaves(state.waveResults),
  };
}

const legacy = {
  meta: samples.meta,
  settings: legacySettings(samples.settings),
  codex: samples.codex,
  history: legacyHistory(samples.history),
  runInProgress: legacyRun(samples.runInProgress),
};

describe("round trip of all save keys", () => {
  test("the samples carry real progress", () => {
    expect(SLOTS).toEqual([
      "meta",
      "settings",
      "codex",
      "history",
      "runInProgress",
    ]);
    for (const list of Object.values(samples.codex)) {
      expect(list.length).toBeGreaterThan(0);
    }
    expect(samples.history.runs[0]!.waveResults).toHaveLength(30);
    expect(samples.runInProgress.gear.length).toBeGreaterThan(0);
  });

  test("reloads every slot unchanged", () => {
    const storage = new MemoryStorageAdapter();
    const writer = createSaveStore(storage);
    for (const slot of SLOTS) {
      expect(writer.save(slot, samples[slot])).toEqual({ ok: true });
    }
    const reader = createSaveStore(storage);
    for (const slot of SLOTS) {
      expect(reader.load(slot)).toEqual({
        status: "loaded",
        data: samples[slot],
      });
    }
  });
});

describe("v1 payloads missing newer optional fields", () => {
  test.each(SLOTS)("%s keeps every value it already had", (slot) => {
    const result = createSaveStore(storageWith(legacy)).load(slot);
    expect(["loaded", "repaired"]).toContain(result.status);
    expect(result.data).toMatchObject(legacy[slot]);
  });

  test("an old run gains journey defaults and stays playable", () => {
    const { data } = createSaveStore(storageWith(legacy)).load(
      "runInProgress",
    );
    expect(data).toMatchObject({
      pendingRest: false,
      seenEvents: [],
      eventLevels: 0,
      goldSpentBySink: { event: 0 },
    });
    const run = restoreRun(data!);
    const { wave } = run;
    let played = run;
    while (played.wave === wave) played = decide(played, 60);
    expect(played.waveResults.slice(0, wave - 1)).toEqual(
      data!.waveResults.slice(0, wave - 1),
    );
  });

  test.each([
    ["meta", "unlockedRelics"],
    ["meta", "highestBossWaveDefeated"],
    ["codex", "events"],
    ["codex", "hostiles"],
    ["settings", "screenShake"],
  ] as const)("%s without %s keeps its other fields", (slot, missing) => {
    const partial = without(
      samples[slot] as MetaSave & CodexSave & SettingsSave,
      missing,
    );
    const result = createSaveStore(storageWith({ [slot]: partial })).load(slot);
    expect(result.status).toBe("repaired");
    expect(result.data).toMatchObject(partial);
  });

  test("an injected migration upgrades an older schema version", () => {
    const store = createSaveStore(storageWith(samples, 0), {
      0: (_slot, data) => data,
    });
    for (const slot of SLOTS) {
      expect(store.load(slot)).toEqual({
        status: "migrated",
        data: samples[slot],
      });
    }
  });

  test("an unsupported schema version is left untouched in storage", () => {
    const storage = storageWith(samples, 0);
    const store = createSaveStore(storage);
    for (const slot of SLOTS) {
      expect(store.load(slot).status).toBe("unsupported");
      expect(storage.getItem(SAVE_KEYS[slot])).toBe(envelope(samples[slot], 0));
    }
  });

  test("finishing a legacy run appends to the old records", () => {
    const lastWave = restoreRun({ ...samples.runInProgress, wave: 30 });
    const storage = storageWith({
      ...legacy,
      runInProgress: legacyRun(lastWave.checkpoint()),
    });
    const { model, session, vm } = appOn(storage);
    model.dispatch({ type: "continue" });
    session.sim.forceClearWave();
    session.step(IDLE_INPUT, () => {});
    model.syncRun();
    expect(vm().screen).toBe("results");

    const store = createSaveStore(storage);
    const history = store.load("history").data;
    expect(history.runs).toHaveLength(samples.history.runs.length + 1);
    expect(history.runs.slice(1)).toMatchObject(legacy.history.runs);
    const codex = store.load("codex").data;
    for (const key of Object.keys(samples.codex) as (keyof CodexSave)[]) {
      expect(codex[key]).toEqual(expect.arrayContaining([...samples.codex[key]]));
    }
    expect(store.load("meta").data).toEqual(samples.meta);
    expect(store.load("settings").data).toMatchObject(legacy.settings);
  });
});

describe("broken storage", () => {
  test.each(["{", "", "null", "[]", '{"schemaVersion":1}'])(
    "boots and plays over %j in every slot",
    (text) => {
      const storage = new MemoryStorageAdapter();
      for (const slot of SLOTS) storage.setItem(SAVE_KEYS[slot], text);
      for (const slot of SLOTS) {
        expect(createSaveStore(storage).load(slot).status).toBe("corrupt");
      }
      const { model, session } = appOn(storage);
      model.dispatch({ type: "newRun" });
      model.dispatch({ type: "chooseSect", sectId: "huyenLoi" });
      expect(session.phase).toBe("fighting");
      expect(createSaveStore(storage).load("runInProgress").status).toBe(
        "loaded",
      );
    },
  );

  test("a full quota keeps the earlier saves of the same storage", () => {
    const capacity = SLOTS.reduce(
      (used, slot) =>
        used + SAVE_KEYS[slot].length + envelope(samples[slot]).length,
      0,
    );
    const storage = new MemoryStorageAdapter(capacity);
    const seeder = createSaveStore(storage);
    for (const slot of SLOTS) {
      expect(seeder.save(slot, samples[slot])).toEqual({ ok: true });
    }

    let later = restoreRun(samples.runInProgress);
    while (later.wave < samples.runInProgress.wave + 6) {
      later = decide(later, 60);
    }
    const newest = { ...samples.history.runs[1]!, finishedAtMs: 3000 };
    const bigger: SaveDataBySlot = {
      meta: { ...samples.meta, unlockedRelics: ["relic:denDauCan"] },
      settings: { ...samples.settings, masterVolume: 0.123456 },
      codex: fullyUnlockedStore().store.load("codex").data,
      history: { runs: [newest, ...samples.history.runs] },
      runInProgress: later.checkpoint(),
    };
    const store = createSaveStore(storage);
    for (const slot of ["meta", "settings", "codex", "runInProgress"] as const) {
      expect(store.save(slot, bigger[slot])).toEqual({
        ok: false,
        reason: "quota",
      });
      expect(createSaveStore(storage).load(slot)).toEqual({
        status: "loaded",
        data: samples[slot],
      });
    }

    expect(store.save("history", bigger.history)).toEqual({ ok: true });
    expect(createSaveStore(storage).load("history")).toEqual({
      status: "loaded",
      data: { runs: [newest] },
    });
  });

  test("a storage with no room left keeps the run going", () => {
    const seeded = SAVE_KEYS.meta.length + envelope(samples.meta).length;
    const storage = new MemoryStorageAdapter(seeded);
    expect(createSaveStore(storage).save("meta", samples.meta)).toEqual({
      ok: true,
    });
    const { model, session, vm } = appOn(storage);
    model.dispatch({ type: "newRun" });
    model.dispatch({ type: "chooseSect", sectId: "lietHoa" });
    expect(session.phase).toBe("fighting");
    expect(vm().error).toBe(SAVE_ERROR_TEXT);
  });
});

describe("zero permanent combat stats", () => {
  function freshRun(store: MemoryStorageAdapter, sectId: string) {
    const { model, session } = appOn(store);
    model.dispatch({ type: "newRun" });
    model.dispatch({
      type: "chooseSect",
      sectId: sectId as (typeof SECTS)[number],
    });
    expect(session.run.hero.sectId).toBe(sectId);
    return {
      state: session.run.checkpoint(),
      hero: session.sim.snapshot.hero,
      maxHp: session.run.maxHp,
    };
  }

  test.each(SECTS)("a full codex and meta give %s nothing", (sect) => {
    const bare = storageWith({
      meta: { ...samples.meta, highestBossWaveDefeated: 0 },
    });
    const { store } = fullyUnlockedStore();
    const unlocked = storageWith({
      meta: store.load("meta").data,
      codex: store.load("codex").data,
      history: samples.history,
    });
    expect(freshRun(unlocked, sect)).toEqual(freshRun(bare, sect));
  });
});
