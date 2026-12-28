import { describe, expect, test } from "vitest";
import {
  RNG_STREAMS,
  SAVE_KEYS,
  createRngStreams,
  seedRngStreamStates,
  snapshotRngStreams,
  type CodexSave,
  type HistorySave,
  type MetaSave,
  type RngStreamSet,
  type RunHistoryEntry,
  type RunState,
  type SaveDataBySlot,
  type SaveSlot,
  type SettingsSave,
  type StorageAdapter,
} from "../../src/contracts/index.ts";
import {
  MAX_HISTORY_RUNS,
  MemoryStorageAdapter,
  createSaveStore,
  defaultHistory,
  defaultMeta,
  defaultSettings,
} from "../../src/save/index.ts";

const SEED = 20261226;

const meta: MetaSave = {
  unlockedSects: ["huyenLoi", "lietHoa"],
  unlockedRelics: ["relic:jade"],
  highestBossWaveDefeated: 10,
};

const settings: SettingsSave = {
  masterVolume: 0,
  musicVolume: 0.25,
  sfxVolume: 1,
  graphicsQuality: "low",
  autoAim: false,
  screenShake: false,
};

const codex: CodexSave = {
  hostiles: ["enemy:wolf", "traiChuHacLam"],
  gear: ["gear:sword"],
  skills: ["lienLoi", "nhienHuyetCong"],
  events: ["batQuaiTran"],
};

const sword = {
  instanceId: 1,
  defId: "gear:sword",
  slot: "weapon",
  rarity: "rare",
  element: "tho",
  sockets: ["hoa-2", null],
  reforgedStat: { stat: "damagePct", value: 0.1 },
} as const;

const equipped = {
  weapon: 1,
  robe: null,
  hat: null,
  boots: null,
  charm: null,
} as const;

const slotEnhance = {
  weapon: 3,
  robe: 0,
  hat: 0,
  boots: 0,
  charm: 0,
} as const;

const waveResult = {
  wave: 1,
  morphology: "swarm",
  clearSeconds: 91.5,
  goldEarned: 120,
  damageTaken: 14,
  damageBySkill: { lienLoi: 3200 },
} as const;

const run: RunState = {
  seed: SEED,
  phase: "shop",
  wave: 2,
  morphology: "standard",
  hero: {
    sectId: "huyenLoi",
    level: 3,
    xp: 12,
    hp: 88.5,
    activeSkills: [{ skillId: "lienLoi", level: 4, variantId: "lienLoi-a" }],
    buffSkills: [{ skillId: "hoTheLoiCuong", level: 1 }],
    unspentSkillPoints: 1,
  },
  gold: 250,
  goldEarned: 400,
  goldSpent: 150,
  relicId: null,
  manualIds: ["manual:thunder"],
  gear: [sword],
  nextGearInstanceId: 2,
  equipped,
  slotEnhance,
  gems: ["kim-1"],
  potions: { lucDan: 1, tocDan: 0, tamDan: 0, huyetDan: 0, thietDan: 0 },
  forgeCounters: { 1: { elementChanges: 1, reforges: 2 } },
  pendingReforge: {
    instanceId: 1,
    offeredStat: { stat: "armor", value: 3 },
  },
  pendingLevelUps: 1,
  levelUpOffer: {
    options: [
      { kind: "learn", skillId: "loiTrong" },
      { kind: "upgrade", skillId: "lienLoi", toLevel: 5 },
      { kind: "variant", variantId: "lienLoi-b" },
    ],
    resumePhase: "shop",
  },
  manualOffer: ["manual:earth"],
  routeOffer: {
    afterWave: 2,
    branches: [
      { morphology: "swarm", nodeTypes: ["gold"] },
      { morphology: "elite", nodeTypes: ["forge", "rest"] },
    ],
  },
  routeChoices: [
    { afterWave: 2, branch: { morphology: "swarm", nodeTypes: ["gem"] } },
  ],
  eventOffer: { eventId: "suoiLinhDuoc", optionCount: 2 },
  pendingRest: true,
  seenEvents: ["suoiLinhDuoc"],
  eventLevels: 1,
  boons: { maxHp: 30, maxHpPct: 0.05 },
  freeUpgrades: {
    potions: { lucDan: 0, tocDan: 0, tamDan: 0, huyetDan: 1, thietDan: 0 },
    enhance: { weapon: 1, robe: 0, hat: 0, boots: 0, charm: 0 },
  },
  shop: {
    offers: [
      { kind: "gear", gear: sword, price: 480, sold: false },
      { kind: "gem", gemId: "moc-1", price: 150, sold: true },
    ],
    rerollCount: 2,
  },
  waveResults: [waveResult],
  defeatedBy: null,
  rng: seedRngStreamStates(SEED),
};

function historyEntry(finishedAtMs: number): RunHistoryEntry {
  return {
    finishedAtMs,
    seed: SEED,
    sectId: "huyenLoi",
    victory: false,
    waveReached: 7,
    equipped,
    gear: [sword],
    slotEnhance,
    waveResults: [waveResult],
  };
}

const history: HistorySave = { runs: [historyEntry(1)] };

const samples: SaveDataBySlot = {
  meta,
  settings,
  codex,
  history,
  runInProgress: run,
};

const slots = Object.keys(SAVE_KEYS) as SaveSlot[];

function storageWith(slot: SaveSlot, text: string): MemoryStorageAdapter {
  const storage = new MemoryStorageAdapter();
  storage.setItem(SAVE_KEYS[slot], text);
  return storage;
}

function envelope(data: unknown, schemaVersion = 1): string {
  return JSON.stringify({ schemaVersion, data });
}

function draw(streams: RngStreamSet): number[][] {
  return RNG_STREAMS.map((stream) =>
    Array.from({ length: 8 }, () => streams[stream].nextUint32()),
  );
}

describe("round trip", () => {
  test.each(slots)("%s survives a reload and can be cleared", (slot) => {
    const storage = new MemoryStorageAdapter();
    expect(createSaveStore(storage).save(slot, samples[slot])).toEqual({
      ok: true,
    });
    const reloaded = createSaveStore(storage);
    expect(reloaded.load(slot)).toEqual({
      status: "loaded",
      data: samples[slot],
    });
    reloaded.clear(slot);
    expect(reloaded.load(slot).status).toBe("empty");
  });

  test("empty storage yields defaults and no run", () => {
    const store = createSaveStore(new MemoryStorageAdapter());
    expect(store.load("meta").data).toEqual(defaultMeta());
    expect(store.load("settings").data).toEqual(defaultSettings());
    expect(store.load("history").data).toEqual(defaultHistory());
    expect(store.load("runInProgress").data).toBeNull();
  });
});

describe("rng determinism across reload", () => {
  test("all six streams continue exactly where they were saved", () => {
    const storage = new MemoryStorageAdapter();
    const live = createRngStreams(run.rng);
    RNG_STREAMS.forEach((stream, index) => {
      for (let step = 0; step <= index; step += 1) live[stream].nextUint32();
    });
    createSaveStore(storage).save("runInProgress", {
      ...run,
      rng: snapshotRngStreams(live),
    });
    const expected = draw(live);

    for (let reload = 0; reload < 2; reload += 1) {
      const loaded = createSaveStore(storage).load("runInProgress").data;
      expect(loaded).not.toBeNull();
      expect(draw(createRngStreams(loaded!.rng))).toEqual(expected);
    }
  });

  test.each(RNG_STREAMS)("a run without a valid %s stream is rejected", (s) => {
    for (const state of [undefined, [0, 0, 0, 0], [1, 2, 3]]) {
      const data = { ...run, rng: { ...run.rng, [s]: state } };
      const store = createSaveStore(
        storageWith("runInProgress", envelope(data)),
      );
      expect(store.load("runInProgress")).toEqual({
        status: "corrupt",
        data: null,
      });
    }
  });
});

describe("corrupted data", () => {
  test.each(slots)("%s falls back on unreadable text", (slot) => {
    for (const text of ["{oops", "null", "[]", '{"data":{}}', envelope(7)]) {
      const result = createSaveStore(storageWith(slot, text)).load(slot);
      expect(result.status).toBe("corrupt");
    }
  });

  test.each([
    ["missing field", { ...run, hero: undefined }],
    ["bad phase", { ...run, phase: "lobby" }],
    ["bad shop offer", { ...run, shop: { offers: [{}], rerollCount: 0 } }],
    ["non-finite number", { ...run, gold: null }],
  ])("a run with a %s is discarded", (_, data) => {
    const store = createSaveStore(storageWith("runInProgress", envelope(data)));
    expect(store.load("runInProgress").data).toBeNull();
  });

  test("records keep their valid fields and list items", () => {
    const damaged = {
      unlockedSects: ["lietHoa", "unknown"],
      highestBossWaveDefeated: 15,
    };
    const store = createSaveStore(storageWith("meta", envelope(damaged)));
    expect(store.load("meta")).toEqual({
      status: "repaired",
      data: {
        unlockedSects: ["huyenLoi", "lietHoa"],
        unlockedRelics: [],
        highestBossWaveDefeated: 15,
      },
    });
  });

  test("a run saved before the event sink existed is kept", () => {
    const goldSpentBySink = {
      gear: 1,
      enhance: 2,
      gem: 0,
      potion: 0,
      reforge: 0,
    };
    const store = createSaveStore(
      storageWith("runInProgress", envelope({ ...run, goldSpentBySink })),
    );
    expect(store.load("runInProgress")).toMatchObject({
      status: "repaired",
      data: { goldSpentBySink: { ...goldSpentBySink, event: 0 } },
    });
  });

  test("history drops only the broken entries", () => {
    const data = { runs: [historyEntry(1), { seed: 1 }, historyEntry(2)] };
    const store = createSaveStore(storageWith("history", envelope(data)));
    expect(store.load("history").data.runs.map((r) => r.finishedAtMs)).toEqual([
      1, 2,
    ]);
  });

  test("invalid data is refused and the previous save is kept", () => {
    const store = createSaveStore(new MemoryStorageAdapter());
    store.save("runInProgress", run);
    expect(store.save("runInProgress", { ...run, gold: Number.NaN })).toEqual({
      ok: false,
      reason: "invalid",
    });
    expect(store.load("runInProgress").data).toEqual(run);
  });
});

describe("storage failures", () => {
  test.each(slots)("%s stays readable in-session on quota errors", (slot) => {
    const store = createSaveStore(new MemoryStorageAdapter(10));
    expect(store.save(slot, samples[slot])).toEqual({
      ok: false,
      reason: "quota",
    });
    expect(store.load(slot).data).toEqual(samples[slot]);
  });

  test("history sheds its oldest runs to fit the quota", () => {
    const storage = new MemoryStorageAdapter(1500);
    const runs = [4, 1, 3, 2].map(historyEntry);
    expect(createSaveStore(storage).save("history", { runs }).ok).toBe(true);
    const kept = createSaveStore(storage).load("history").data.runs;
    expect(kept.map((r) => r.finishedAtMs)).toEqual([4, 3]);
  });

  test("history is capped", () => {
    const store = createSaveStore(new MemoryStorageAdapter());
    const runs = Array.from({ length: MAX_HISTORY_RUNS + 3 }, (_, index) =>
      historyEntry(index),
    );
    store.save("history", { runs });
    const kept = store.load("history").data.runs;
    expect(kept).toHaveLength(MAX_HISTORY_RUNS);
    expect(kept[0]?.finishedAtMs).toBe(3);
  });

  test("a storage that always throws never crashes the game", () => {
    const deny = (): never => {
      throw new Error("SecurityError");
    };
    const storage: StorageAdapter = {
      getItem: deny,
      setItem: deny,
      removeItem: deny,
    };
    const store = createSaveStore(storage);
    expect(store.load("settings")).toEqual({
      status: "unavailable",
      data: defaultSettings(),
    });
    expect(store.save("settings", settings)).toEqual({
      ok: false,
      reason: "unavailable",
    });
    expect(store.load("settings").data).toEqual(settings);
    expect(store.clear("settings").ok).toBe(false);
    expect(store.load("settings").status).toBe("empty");
  });
});

describe("schema versions", () => {
  test("an older save runs through the migration hook", () => {
    const storage = storageWith("settings", envelope({ volume: 0.3 }, 0));
    const store = createSaveStore(storage, {
      0: (_, data) => ({
        ...defaultSettings(),
        masterVolume: (data as { volume: number }).volume,
      }),
    });
    expect(store.load("settings")).toEqual({
      status: "migrated",
      data: { ...defaultSettings(), masterVolume: 0.3 },
    });
  });

  test("newer, unmigratable and failing migrations fall back", () => {
    const newer = storageWith("meta", envelope(meta, 2));
    expect(createSaveStore(newer).load("meta").status).toBe("unsupported");
    const older = storageWith("meta", envelope(meta, 0));
    expect(createSaveStore(older).load("meta").status).toBe("unsupported");
    const failing = createSaveStore(older, {
      0: () => {
        throw new Error("boom");
      },
    });
    expect(failing.load("meta").status).toBe("corrupt");
  });
});
