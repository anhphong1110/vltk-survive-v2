import { describe, expect, test } from "vitest";
import type { RunState } from "../../src/contracts/index.ts";
import { WaveSession } from "../../src/render/loop/waveSession.ts";
import { createSaveStore, MemoryStorageAdapter } from "../../src/save/index.ts";
import { AppModel, type AppAction } from "../../src/view-models/app/appModel.ts";
import { campState } from "./camp.fixtures.ts";

const STATS = { autoAim: true, fps: 60, drawCalls: 0 };

function createApp(storage = new MemoryStorageAdapter()) {
  const session = new WaveSession();
  const model = new AppModel({
    session,
    store: createSaveStore(storage),
    touch: false,
    nextSeed: () => 11,
    applyAutoAim: () => {},
  });
  return {
    model,
    session,
    storage,
    vm: () => model.view(STATS),
    send: (...actions: AppAction[]) => {
      for (const action of actions) model.dispatch(action);
    },
    saved: () => createSaveStore(storage).load("runInProgress").data!,
  };
}

function continueFrom(state: RunState) {
  const storage = new MemoryStorageAdapter();
  createSaveStore(storage).save("runInProgress", state);
  const app = createApp(storage);
  app.send({ type: "continue" });
  return app;
}

describe("shop and forge flow", () => {
  test("walks shop to forge and back, then into the next stage", () => {
    const app = continueFrom(campState());
    expect(app.vm().shop).toMatchObject({ nextStage: 4 });
    expect(app.vm().forge).toBeNull();

    app.send({ type: "enterForge" });
    expect(app.vm().forge).toMatchObject({ tab: "enhance", nextStage: 4 });
    expect(app.saved().phase).toBe("forge");

    app.send({ type: "enterShop" });
    expect(app.saved().phase).toBe("shop");

    app.send({ type: "nextWave" });
    expect(app.session.wave).toBe(4);
    expect(app.model.simulating).toBe(true);
    expect(app.vm()).toMatchObject({ shop: null, forge: null });
    expect(app.saved()).toMatchObject({ phase: "combat", shop: null });
  });

  test("saves purchases, rerolls and enhancements", () => {
    const app = continueFrom(campState());
    const gold = app.vm().shop!.gold;
    const reroll = app.vm().shop!.reroll.price!;

    app.send({ type: "rerollShop" });
    expect(app.saved().shop?.rerollCount).toBe(1);
    expect(app.saved().gold).toBe(gold - reroll);

    app.send({ type: "buyPotion", potionId: "lucDan" });
    expect(app.saved().potions.lucDan).toBe(1);

    app.send({ type: "enterForge" }, { type: "enhanceSlot", slot: "weapon" });
    expect(app.saved().slotEnhance.weapon).toBe(1);
    expect(app.saved()).toEqual(app.session.run.checkpoint());
  });

  test("ignores camp commands under an overlay", () => {
    const app = continueFrom(campState());
    app.send({ type: "pause" });
    const before = app.session.run.checkpoint();
    app.send(
      { type: "rerollShop" },
      { type: "enterForge" },
      { type: "nextWave" },
    );
    expect(app.session.run.checkpoint()).toEqual(before);
  });

  test("keeps a pending reforge on the forge across a reload", () => {
    const app = continueFrom(campState());
    app.send({ type: "enterForge" }, { type: "reforgeGear", instanceId: 1 });
    const pending = app.saved().pendingReforge;
    expect(pending).not.toBeNull();

    const next = createApp(app.storage);
    next.send({ type: "continue" });
    expect(next.session.run.phase).toBe("forge");
    expect(next.vm().forge).toMatchObject({
      pending: { item: { instanceId: 1 } },
      leaveBlocked: expect.stringContaining("Giữ cũ"),
    });
    expect(next.session.run.pendingReforge).toEqual(pending);

    next.send(
      { type: "enterShop" },
      { type: "nextWave" },
      { type: "back" },
      { type: "back" },
    );
    expect(next.session.run.phase).toBe("forge");
    expect(next.session.run.pendingReforge).toEqual(pending);

    next.send({ type: "resolveReforge", keep: "offered" }, { type: "nextWave" });
    expect(next.saved()).toMatchObject({ wave: 4, pendingReforge: null });
    const sword = next.saved().gear.find((item) => item.instanceId === 1);
    expect(sword?.reforgedStat).toEqual(pending!.offeredStat);
  });

  test("returns a pending reforge to the forge even if saved elsewhere", () => {
    const app = continueFrom(
      campState({
        pendingReforge: {
          instanceId: 1,
          offeredStat: { stat: "armor", value: 4 },
        },
      }),
    );
    expect(app.session.run.phase).toBe("forge");
  });

  test("resumes the same shop stock", () => {
    const app = continueFrom(campState());
    app.send({ type: "buyPotion", potionId: "lucDan" });
    const next = createApp(app.storage);
    next.send({ type: "continue" });
    expect(next.session.run.shop).toEqual(app.session.run.shop);
    expect(next.vm().shop).toEqual(app.vm().shop);
  });

  test("sends a bag item to the forge from the inventory", () => {
    const app = continueFrom(campState());
    app.send({ type: "openInventory" });
    expect(app.vm().inventory?.forgeBlocked).toBeNull();
    app.send({ type: "sendToForge", instanceId: 2 });
    expect(app.vm()).toMatchObject({
      overlay: null,
      forge: { tab: "temper", item: { instanceId: 2 } },
    });
  });

  test("clears a pending preview when equipment changes", () => {
    const app = continueFrom(campState());
    app.send(
      { type: "enterForge" },
      {
        type: "selectForge",
        patch: { tab: "temper", instanceId: 2, element: "moc" },
      },
    );
    expect(app.vm().forge?.preview).not.toBeNull();

    app.send({ type: "openInventory" }, { type: "equipGear", instanceId: 2 });
    app.send({ type: "back" });
    expect(app.vm().forge).toMatchObject({ element: null, preview: null });
  });

  test("retries a failed save", () => {
    const storage = new MemoryStorageAdapter();
    const app = createApp(storage);
    createSaveStore(storage).save("runInProgress", campState());
    app.send({ type: "continue" }, { type: "enterForge" });
    const write = storage.setItem.bind(storage);
    storage.setItem = () => {
      throw new Error("full");
    };
    app.send({ type: "reforgeGear", instanceId: 1 });
    expect(app.vm().error).not.toBeNull();
    expect(app.saved().pendingReforge).toBeNull();

    storage.setItem = write;
    app.send({ type: "retrySave" });
    expect(app.vm().error).toBeNull();
    expect(app.saved().pendingReforge).not.toBeNull();
  });

  test("stays put when the forge shortcut names a missing item", () => {
    const app = continueFrom(campState());
    app.send({ type: "openInventory" });
    app.send({ type: "sendToForge", instanceId: 404 });
    expect(app.session.run.phase).toBe("shop");
    expect(app.vm().overlay).toBe("inventory");
  });

  test("blocks the forge shortcut during combat", () => {
    const app = continueFrom(campState());
    app.send({ type: "nextWave" }, { type: "openInventory" });
    expect(app.vm().inventory?.forgeBlocked).not.toBeNull();
    app.send({ type: "sendToForge", instanceId: 2 });
    expect(app.session.run.phase).toBe("combat");
    expect(app.vm().overlay).toBe("inventory");
  });
});
