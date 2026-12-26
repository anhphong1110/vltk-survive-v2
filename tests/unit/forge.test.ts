import { describe, expect, test } from "vitest";
import {
  ENHANCE_STEPS,
  GEAR_SLOTS,
  MAX_ENHANCE_RESONANCE,
  seedRngStreamStates,
  type EnhanceLevel,
  type GearSlot,
  type RunState,
} from "../../src/contracts/index.ts";
import { REFORGE_POOL_SPECS } from "../../src/data/gear/gems.ts";
import {
  canChangeElement,
  canEnhanceSlot,
  canReforgeGear,
  canRemoveGem,
  canResolveReforge,
  canSocketGem,
  changeElement,
  enhanceSlot,
  previewElementChange,
  previewEnhanceSlot,
  previewRemoveGem,
  previewSocketGem,
  reforgeGear,
  removeGem,
  resolveReforge,
  sellGear,
  socketGem,
  socketLockInfo,
} from "../../src/rules/index.ts";
import { createSaveStore, MemoryStorageAdapter } from "../../src/save/index.ts";
import {
  changedStreams,
  deepFreeze,
  gearItem,
  runState,
} from "./runState.fixtures.ts";

function atLevel(slot: GearSlot, level: EnhanceLevel): RunState {
  return runState({
    wave: 16,
    slotEnhance: { ...runState().slotEnhance, [slot]: level },
  });
}

function armed(overrides: Partial<RunState> = {}): RunState {
  return runState({
    gear: [
      gearItem(0, { element: "kim" }),
      gearItem(1, { slot: "robe", element: "thuy" }),
    ],
    nextGearInstanceId: 2,
    equipped: { ...runState().equipped, weapon: 0, robe: 1 },
    ...overrides,
  });
}

describe("enhancing", () => {
  test.each(GEAR_SLOTS)("takes %s to +8 and activates resonance", (slot) => {
    let state = runState({ wave: 16 });
    const costs: number[] = [];
    for (const step of ENHANCE_STEPS) {
      const preview = previewEnhanceSlot(state, slot);
      expect(preview).toMatchObject({
        currentLevel: step.level - 1,
        nextLevel: step.level,
        cost: step.cost,
        activatesResonance: step.level === 8,
        resonance: MAX_ENHANCE_RESONANCE[slot],
        canAfford: true,
        reason: null,
      });
      expect(preview.nextBonusPct! - preview.currentBonusPct).toBeCloseTo(
        step.bonusPct,
      );
      const result = enhanceSlot(deepFreeze(state), slot);
      expect(result.ok).toBe(true);
      costs.push(state.gold - result.state.gold);
      state = result.state;
    }
    expect(costs).toEqual([60, 110, 180, 260, 360, 480, 620, 780]);
    expect(state.goldSpent).toBe(2850);
    expect(state.slotEnhance[slot]).toBe(8);
    expect(previewEnhanceSlot(state, slot).currentBonusPct).toBeCloseTo(0.52);
    expect(canEnhanceSlot(state, slot)).toEqual({
      ok: false,
      reason: "capReached",
    });
  });

  test("locks +6 to +8 before zone 3", () => {
    for (const level of [5, 6, 7] as const) {
      const state = { ...atLevel("hat", level), wave: 15 };
      expect(canEnhanceSlot(state, "hat")).toMatchObject({
        ok: false,
        reason: "zoneLocked",
        cost: ENHANCE_STEPS[level]!.cost,
      });
      expect(enhanceSlot(state, "hat").state).toBe(state);
    }
    expect(canEnhanceSlot(atLevel("hat", 5), "hat")).toEqual({
      ok: true,
      cost: 480,
      nextLevel: 6,
    });
  });

  test("previews without enough gold", () => {
    const state = runState({ gold: 59 });
    expect(previewEnhanceSlot(state, "boots")).toMatchObject({
      cost: 60,
      canAfford: false,
      reason: "notEnoughGold",
    });
  });
});

describe("socketing", () => {
  test("socketing is free and removal costs 60 and returns the gem", () => {
    const state = deepFreeze(armed({ gems: ["kim-1", "kim-1"] }));
    const preview = previewSocketGem(state, 0, 1, "kim-1");
    expect(preview).toMatchObject({ cost: 0, canAfford: true, reason: null });
    expect(preview.gear!.sockets).toEqual([null, "kim-1"]);
    expect(preview.ring.openCount).toBeGreaterThan(0);
    expect(preview.resonance).toMatchObject({ level: 0, active: false });

    const socketed = socketGem(state, 0, 1, "kim-1").state;
    expect(socketed.gear[0]!.sockets).toEqual([null, "kim-1"]);
    expect(socketed.gems).toEqual(["kim-1"]);
    expect(socketed.gold).toBe(state.gold);

    const removal = previewRemoveGem(deepFreeze(socketed), 0, 1);
    expect(removal).toMatchObject({ cost: 60, canAfford: true, reason: null });
    expect(removal.gear!.sockets).toEqual([null, null]);

    const removed = removeGem(socketed, 0, 1).state;
    expect(removed.gear[0]!.sockets).toEqual([null, null]);
    expect(removed.gems).toEqual(["kim-1", "kim-1"]);
    expect(removed.gold).toBe(state.gold - 60);
    expect(removed.goldSpent).toBe(60);
  });

  test("refuses invalid sockets, missing gems and empty removal", () => {
    const state = armed({ gems: ["kim-1"] });
    for (const check of [
      canSocketGem(state, 9, 0, "kim-1"),
      canSocketGem(state, 0, 2, "kim-1"),
      canSocketGem(state, 0, 0, "moc-1"),
      canRemoveGem(state, 0, 0),
      canRemoveGem(state, 9, 0),
    ]) {
      expect(check).toMatchObject({ ok: false, reason: "invalidTarget" });
    }
    expect(removeGem(state, 0, 0).state).toBe(state);
    const filled = socketGem(state, 0, 0, "kim-1").state;
    expect(canRemoveGem({ ...filled, gold: 59 }, 0, 0)).toEqual({
      ok: false,
      reason: "notEnoughGold",
      cost: 60,
    });
    expect(previewRemoveGem({ ...filled, gold: 59 }, 0, 0)).toMatchObject({
      canAfford: false,
      reason: "notEnoughGold",
    });
  });

  test("explains locked rare sockets", () => {
    const single = gearItem(0, { sockets: [null] });
    expect(socketLockInfo(single, 1)).toEqual({
      openSockets: 1,
      maxSockets: 2,
      lockedSockets: 1,
      zoneDropSockets: 1,
      reason: "zoneLocked",
    });
    expect(socketLockInfo(gearItem(1), 3)).toMatchObject({
      lockedSockets: 0,
      reason: null,
    });
  });
});

describe("element swapping", () => {
  test("previews the ring without changing state", () => {
    const state = deepFreeze(armed());
    const snapshot = structuredClone(state);
    const preview = previewElementChange(state, 1, "moc");
    expect(preview).toMatchObject({
      cost: 120,
      changesUsed: 0,
      maxChanges: 3,
      canAfford: true,
      reason: null,
    });
    expect(preview.nextRing).not.toEqual(preview.currentRing);
    expect(state).toEqual(snapshot);
    expect(changeElement(state, 1, "moc").state.gear[1]!.element).toBe("moc");
  });

  test("allows three swaps costing 120, 200 and 280", () => {
    let state = armed();
    const costs: number[] = [];
    for (const element of ["moc", "hoa", "tho"] as const) {
      const result = changeElement(deepFreeze(state), 0, element);
      expect(result.ok).toBe(true);
      costs.push(state.gold - result.state.gold);
      state = result.state;
    }
    expect(costs).toEqual([120, 200, 280]);
    expect(state.forgeCounters[0]).toEqual({ elementChanges: 3, reforges: 0 });
    expect(canChangeElement(state, 0, "kim")).toEqual({
      ok: false,
      reason: "capReached",
    });
    expect(previewElementChange(state, 0, "kim")).toMatchObject({
      cost: null,
      changesUsed: 3,
      canAfford: false,
      reason: "capReached",
    });
  });

  test("refuses the current element, missing items and empty purses", () => {
    expect(canChangeElement(armed(), 0, "kim")).toMatchObject({
      reason: "invalidTarget",
    });
    expect(canChangeElement(armed(), 9, "moc")).toMatchObject({
      reason: "invalidTarget",
    });
    expect(canChangeElement(armed({ gold: 119 }), 0, "moc")).toEqual({
      ok: false,
      reason: "notEnoughGold",
      cost: 120,
    });
  });
});

describe("reforging", () => {
  test("offers a pool line using only the forge stream", () => {
    const pool = REFORGE_POOL_SPECS.find(({ slot }) => slot === "weapon")!;
    for (let seed = 0; seed < 200; seed += 1) {
      const state = armed({ rng: seedRngStreamStates(seed) });
      const after = reforgeGear(state, 0).state;
      const offered = after.pendingReforge!.offeredStat;
      const line = pool.lines.find(({ stat }) => stat === offered.stat)!;
      expect(offered.value).toBeGreaterThanOrEqual(line.min);
      expect(offered.value).toBeLessThanOrEqual(line.max);
      expect(changedStreams(state, after)).toEqual(["forge"]);
      expect(after.gear).toEqual(state.gear);
    }
  });

  test("keeps the current line or takes the new one", () => {
    const current = { stat: "armorPen", value: 0.05 } as const;
    const state = armed({
      gear: [gearItem(0, { reforgedStat: current })],
    });
    const pending = reforgeGear(deepFreeze(state), 0).state;
    const offered = pending.pendingReforge!.offeredStat;
    const kept = resolveReforge(deepFreeze(pending), "current").state;
    expect(kept.pendingReforge).toBeNull();
    expect(kept.gear[0]!.reforgedStat).toEqual(current);
    const taken = resolveReforge(pending, "offered").state;
    expect(taken.pendingReforge).toBeNull();
    expect(taken.gear[0]!.reforgedStat).toEqual(offered);
    expect(changedStreams(pending, taken)).toEqual([]);
  });

  test("allows five reforges at 100 plus 40 per step", () => {
    let state = armed();
    const costs: number[] = [];
    for (let step = 0; step < 5; step += 1) {
      const result = reforgeGear(state, 0);
      costs.push(state.gold - result.state.gold);
      state = resolveReforge(result.state, "offered").state;
    }
    expect(costs).toEqual([100, 140, 180, 220, 260]);
    expect(canReforgeGear(state, 0)).toEqual({
      ok: false,
      reason: "capReached",
    });
  });

  test("blocks other reforges while one is pending", () => {
    const pending = reforgeGear(armed(), 0).state;
    for (const id of [0, 1]) {
      expect(reforgeGear(pending, id)).toMatchObject({
        ok: false,
        reason: "reforgePending",
        state: pending,
      });
    }
    expect(sellGear({ ...pending, equipped: runState().equipped }, 0)).toEqual(
      expect.objectContaining({ ok: false, reason: "reforgePending" }),
    );
  });

  test("refuses common, missing and unaffordable items", () => {
    const common = armed({
      gear: [gearItem(0, { rarity: "common", sockets: [] })],
    });
    expect(canReforgeGear(common, 0)).toMatchObject({
      reason: "invalidTarget",
    });
    expect(canReforgeGear(armed(), 9)).toMatchObject({
      reason: "invalidTarget",
    });
    expect(canReforgeGear(armed({ gold: 99 }), 0)).toEqual({
      ok: false,
      reason: "notEnoughGold",
      cost: 100,
    });
    expect(canResolveReforge(armed())).toEqual({
      ok: false,
      reason: "invalidTarget",
    });
    expect(resolveReforge(armed(), "offered").ok).toBe(false);
  });

  test("survives a save and reload before resolving", () => {
    const storage = new MemoryStorageAdapter();
    const pending = reforgeGear(armed(), 0).state;
    expect(createSaveStore(storage).save("runInProgress", pending)).toEqual({
      ok: true,
    });
    const loaded = createSaveStore(storage).load("runInProgress");
    expect(loaded.status).toBe("loaded");
    const restored = loaded.data!;
    expect(restored).toEqual(pending);
    expect(canReforgeGear(restored, 1)).toMatchObject({
      reason: "reforgePending",
    });
    expect(resolveReforge(restored, "offered")).toEqual(
      resolveReforge(pending, "offered"),
    );
  });
});
