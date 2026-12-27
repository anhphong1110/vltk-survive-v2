import { describe, expect, test } from "vitest";
import { SAVE_KEYS, type RunState } from "../../src/contracts/index.ts";
import { EVENT_SPECS } from "../../src/data/events.ts";
import { offerEvent } from "../../src/rules/events.ts";
import { routeOfferAfter } from "../../src/rules/routes.ts";
import { createSaveStore, MemoryStorageAdapter } from "../../src/save/index.ts";
import {
  createGameContent,
  createSimulatedGear,
  grantProgressionFloor,
  Run,
} from "../../src/sim/index.ts";
import { createAutopilot } from "../balance/autopilot.ts";
import { playWave } from "../balance/waveRun.ts";
import { runState, SEED } from "./runState.fixtures.ts";

const content = createGameContent();
const loadout = createSimulatedGear(content);

function resume(restore: RunState): Run {
  return new Run({ seed: SEED, content, loadout, restore });
}

function atFirstFork(overrides: Partial<RunState> = {}): Run {
  return resume(
    runState({
      phase: "pathMap",
      wave: 2,
      routeOffer: routeOfferAfter(2),
      seenEvents: EVENT_SPECS.map((spec) => spec.id).filter(
        (id) => id !== "tanQuyenCamThuat",
      ),
      ...overrides,
    }),
  );
}

function roundTrip(run: Run): Run {
  const store = createSaveStore(new MemoryStorageAdapter());
  const saved = run.checkpoint();
  expect(store.save("runInProgress", saved)).toEqual({ ok: true });
  const restored = resume(store.load("runInProgress").data!);
  expect(restored.checkpoint()).toEqual(saved);
  return restored;
}

function loadStored(data: object) {
  const storage = new MemoryStorageAdapter();
  const store = createSaveStore(storage);
  store.save("runInProgress", runState());
  const key = SAVE_KEYS.runInProgress;
  const envelope = JSON.parse(storage.getItem(key)!) as { data: unknown };
  storage.setItem(key, JSON.stringify({ ...envelope, data }));
  return store.load("runInProgress");
}

describe("journey between waves", () => {
  test("rests after the event level-up and before the shop", () => {
    const run = atFirstFork();
    run.chooseRoute(1);
    expect(run.phase).toBe("event");
    expect(run.journey.eventOffer?.eventId).toBe("tanQuyenCamThuat");

    run.resolveEvent(0);
    expect(run.phase).toBe("levelUp");
    expect(run.levelUpOffer?.resumePhase).toBe("rest");
    expect(() => run.enterShop()).toThrow("rest");

    while (run.levelUpOffer !== null) run.chooseLevelUp(0);
    expect(run.phase).toBe("rest");
    expect(run.shop).toBeNull();
    expect(() => run.enterShop()).toThrow("rest");
    expect(() => run.startNextWave()).toThrow("rest");

    run.takeRest("meditate");
    expect(run.phase).toBe("shop");
    expect(run.shop).not.toBeNull();
    run.startNextWave();
    expect(run.waveSpec.morphology).toBe("elite");
  });

  test("raises current HP together with meditated max HP", () => {
    const run = atFirstFork();
    run.chooseRoute(1);
    run.declineEvent();
    const { hp } = run.hero;
    const { maxHp } = run;

    run.takeRest("meditate");

    expect(run.maxHp).toBe(Math.round(maxHp * 1.05));
    expect(run.hero.hp).toBeCloseTo(hp + run.maxHp - maxHp);
    run.startNextWave();
    expect(run.sim.snapshot.hero.maxHp).toBe(run.maxHp);
  });

  test("resumes at the fork, the event and the rest", () => {
    const fork = roundTrip(atFirstFork());
    expect(fork.phase).toBe("pathMap");

    fork.chooseRoute(1);
    const event = roundTrip(fork);
    expect(event.phase).toBe("event");
    expect(event.journey.pendingRest).toBe(true);

    event.declineEvent();
    const rest = roundTrip(event);
    expect(rest.phase).toBe("rest");
    expect(rest.journey.pendingRest).toBe(true);
  });

  test("resumes an event level-up that still owes a rest", () => {
    const run = atFirstFork();
    run.chooseRoute(1);
    run.resolveEvent(0);

    const restored = roundTrip(run);
    while (restored.levelUpOffer !== null) restored.chooseLevelUp(0);

    expect(restored.phase).toBe("rest");
  });

  test("keeps the event level on top of the progression floor", () => {
    const fresh = { level: 1, xp: 0 };
    const run = atFirstFork({
      wave: 5,
      routeOffer: routeOfferAfter(5),
      hero: { ...runState().hero, ...fresh, hp: 1000 },
    });
    run.chooseRoute(1);
    run.resolveEvent(0);
    run.autoResolveLevelUps();
    const resumed = roundTrip(run);
    resumed.startNextWave();

    expect(playWave(resumed, createAutopilot("p50", 1)).status).toBe(
      "cleared",
    );

    const floor = grantProgressionFloor(6, fresh, 0).progress;
    expect(resumed.hero).toMatchObject({
      level: floor.level + 1,
      xp: floor.xp,
    });
  }, 30_000);

  test.each([
    ["shop", null],
    ["forge", null],
    ["levelUp", { options: [], resumePhase: "shop" }],
  ] as const)("rejects a %s save that still owes a rest", (phase, offer) => {
    const state = runState({ phase, levelUpOffer: offer, pendingRest: true });

    expect(() => resume(state)).toThrow("rest is pending");
  });

  test("picks the same event again from the same stream", () => {
    const state = runState({ wave: 2 });

    expect(offerEvent(state).eventOffer).toEqual(offerEvent(state).eventOffer);
  });

  test("fills the journey of an older save", () => {
    const {
      pendingRest,
      seenEvents,
      eventLevels,
      boons,
      freeUpgrades,
      ...older
    } = runState();
    const defaults = {
      pendingRest,
      seenEvents,
      eventLevels,
      boons,
      freeUpgrades,
    };
    expect(loadStored(older)).toEqual({
      status: "repaired",
      data: { ...older, ...defaults },
    });
  });

  test("defaults the event sink of a save that predates it", () => {
    const spent = { gear: 5, enhance: 10, gem: 0, potion: 3, reforge: 0 };
    const loaded = loadStored({ ...runState(), goldSpentBySink: spent });
    const sinks = { ...spent, event: 0 };

    expect(loaded.status).toBe("repaired");
    expect(loaded.data!.goldSpentBySink).toEqual(sinks);
    expect(resume(loaded.data!).goldSpentBySink).toEqual(sinks);
  });
});
