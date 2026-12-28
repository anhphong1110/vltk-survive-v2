import { describe, expect, test } from "vitest";
import { SAVE_KEYS, type RunState } from "../../src/contracts/index.ts";
import { createSaveStore, MemoryStorageAdapter } from "../../src/save/index.ts";
import { runState } from "./runState.fixtures.ts";

function legacyState(overrides: Record<string, unknown>) {
  const state = runState();
  const hero = {
    ...state.hero,
    unspentSkillPoints: undefined,
    reserveActiveSkills: undefined,
    reserveBuffSkills: undefined,
  };
  return { ...state, hero, ...overrides };
}

function loadLegacy(overrides: Record<string, unknown>): RunState {
  const storage = new MemoryStorageAdapter();
  const data = legacyState(overrides);
  storage.setItem(
    SAVE_KEYS.runInProgress,
    JSON.stringify({ schemaVersion: 1, data }),
  );
  const loaded = createSaveStore(storage).load("runInProgress");
  if (loaded.data === null) throw new Error(`Not loaded: ${loaded.status}`);
  return loaded.data;
}

const OFFER = {
  options: [{ kind: "upgrade", skillId: "lienLoi", toLevel: 2 }],
  resumePhase: "combat",
};

describe("legacy run migration", () => {
  test("fills the skill tree fields of an older run", () => {
    const state = loadLegacy({});

    expect(state.phase).toBe("shop");
    expect(state.hero).toMatchObject({
      unspentSkillPoints: 0,
      reserveActiveSkills: [],
      reserveBuffSkills: [],
    });
  });

  test("banks pending level-ups outside the level-up phase", () => {
    const state = loadLegacy({ pendingLevelUps: 2 });

    expect(state.hero.unspentSkillPoints).toBe(2);
    expect(state.pendingLevelUps).toBe(0);
  });

  test("leaves an open level-up offer and resumes where it paused", () => {
    const state = loadLegacy({
      phase: "levelUp",
      pendingLevelUps: 2,
      levelUpOffer: OFFER,
    });

    expect(state.phase).toBe("combat");
    expect(state.levelUpOffer).toBeNull();
    expect(state.pendingLevelUps).toBe(0);
    expect(state.hero.unspentSkillPoints).toBe(2);
  });

  test("banks one point for an open offer with nothing pending", () => {
    const state = loadLegacy({
      phase: "levelUp",
      pendingLevelUps: 0,
      levelUpOffer: OFFER,
    });

    expect(state.hero.unspentSkillPoints).toBe(1);
  });

  test("falls back to the path map without an offer", () => {
    const state = loadLegacy({ phase: "levelUp", pendingLevelUps: 1 });

    expect(state.phase).toBe("pathMap");
    expect(state.hero.unspentSkillPoints).toBe(1);
  });

  test("keeps banked points and reserve skills of a current run", () => {
    const current = runState({
      hero: {
        ...runState().hero,
        unspentSkillPoints: 4,
        reserveActiveSkills: [
          { skillId: "loiTrong", level: 2, variantId: null },
        ],
        reserveBuffSkills: [],
      },
    });
    const store = createSaveStore(new MemoryStorageAdapter());
    store.save("runInProgress", current);

    expect(store.load("runInProgress").data).toEqual(current);
  });
});
