import { describe, expect, test } from "vitest";
import {
  SECTS,
  type EventId,
  type SectId,
} from "../../src/contracts/index.ts";
import { EVENT_SPECS, EVENT_SPECS_BY_ID } from "../../src/data/events.ts";
import { WaveSession } from "../../src/render/loop/waveSession.ts";
import { createSaveStore, MemoryStorageAdapter } from "../../src/save/index.ts";
import { startingHero } from "../../src/sim/run/heroStart.ts";
import { AppModel } from "../../src/view-models/app/appModel.ts";
import { runState } from "./runState.fixtures.ts";

const STATS = { autoAim: true, fps: 60, drawCalls: 0 };

function continueApp(storage: MemoryStorageAdapter) {
  const session = new WaveSession();
  const model = new AppModel({
    session,
    store: createSaveStore(storage),
    touch: false,
    nextSeed: () => 1,
    applyAutoAim: () => {},
  });
  model.dispatch({ type: "continue" });
  return { model, session, vm: () => model.view(STATS) };
}

function savedEvent(id: EventId, sect: SectId) {
  const spec = EVENT_SPECS_BY_ID[id];
  const storage = new MemoryStorageAdapter();
  const state = runState({
    phase: "event",
    wave: Math.max(10, spec.firstWave),
    hero: { ...startingHero(sect), level: 6, hp: 1e6 },
    eventOffer: { eventId: id, optionCount: spec.choices.length },
    seenEvents: [id],
    pendingRest: true,
  });
  createSaveStore(storage).save("runInProgress", state);
  return { storage, wave: state.wave };
}

type App = ReturnType<typeof continueApp>;

function finishCamp(app: App, wave: number): void {
  const { model, session, vm } = app;
  while (vm().levelUp !== null) {
    model.dispatch({ type: "chooseLevelUp", index: 0 });
  }
  expect(vm().rest).not.toBeNull();
  model.dispatch({ type: "nextWave" });
  expect(session.phase).toBe("intermission");
  model.dispatch({ type: "takeRest", choice: "meditate" });
  expect(vm().shop).not.toBeNull();
  model.dispatch({ type: "nextWave" });
  expect(session.phase).toBe("fighting");
  expect(session.wave).toBe(wave + 1);
}

const CHOICES = EVENT_SPECS.flatMap((spec) =>
  spec.choices.map((choice, index) => [spec.id, choice.id, index] as const),
);

describe.each(SECTS)("events through the UI as %s", (sect) => {
  test.each(CHOICES)("%s / %s never dead-ends", (id, _choice, index) => {
    const { storage, wave } = savedEvent(id, sect);
    const app = continueApp(storage);
    app.model.dispatch({ type: "chooseEvent", optionIndex: index });
    expect(app.session.run.journey.eventOffer).toBeNull();
    if (app.vm().event !== null) {
      expect(app.vm().levelUp).toBeNull();
      app.model.dispatch({ type: "back" });
      expect(app.vm().overlay).toBeNull();
      app.model.dispatch({ type: "continueEvent" });
      expect(app.vm().event).toBeNull();
    }
    finishCamp(app, wave);
  });

  test.each(["tanQuyenCamThuat", "anSiTruyenCong"] as const)(
    "a reload between the %s level-up and the rest keeps both",
    (id) => {
      const { storage, wave } = savedEvent(id, sect);
      const app = continueApp(storage);
      app.model.dispatch({ type: "chooseEvent", optionIndex: 0 });
      expect(app.vm().levelUp).not.toBeNull();
      const reloaded = continueApp(storage);
      expect(reloaded.vm().levelUp).toEqual(app.vm().levelUp);
      finishCamp(reloaded, wave);
    },
  );
});
