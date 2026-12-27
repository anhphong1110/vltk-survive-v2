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
  socketCount,
  evaluateGearRing,
  reforgeInfo,
} from "../../src/rules/index.ts";
import { createSaveStore, MemoryStorageAdapter } from "../../src/save/index.ts";
import {
  changedStreams,
  deepFreeze,
  gearItem,
  runState,
} from "./runState.fixtures.ts";

function forgeState(overrides: Partial<RunState> = {}): RunState {
  return runState({ phase: "forge", ...overrides });
}

function atLevel(slot: GearSlot, level: EnhanceLevel): RunState {
  return forgeState({
    wave: 16,
    slotEnhance: { ...runState().slotEnhance, [slot]: level },
  });
}

function armed(overrides: Partial<RunState> = {}): RunState {
  return forgeState({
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
    let state = forgeState({ wave: 16 });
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
    const state = forgeState({ gold: 59 });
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
    expect(preview.isEquipped).toBe(true);
    expect(preview.nextRing.openCount).toBeGreaterThan(0);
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

  test.each([
    ["common", [], 2, "rarityLimit"],
    ["uncommon", [null], 1, "rarityLimit"],
    ["rare", [null], 1, "fixedAtDrop"],
    ["rare", [null, null], 0, null],
    ["legendary", [null, null], 0, null],
  ] as const)(
    "explains the locked sockets of a %s item with sockets %j",
    (rarity, sockets, lockedSockets, reason) => {
      expect(socketLockInfo(gearItem(0, { rarity, sockets }), 1)).toEqual({
        openSockets: sockets.length,
        maxSockets: 2,
        lockedSockets,
        zoneDropSockets: socketCount(rarity, 1),
        reason,
      });
    },
  );
});

describe("previewing gear", () => {
  const bare = { hat: null, boots: null, charm: null };
  const worn = evaluateGearRing({ weapon: "kim", robe: "thuy", ...bare });

  function withSpare(sockets: readonly ("kim-1" | null)[]): RunState {
    return deepFreeze(
      armed({
        gear: [
          gearItem(0, { element: "kim" }),
          gearItem(1, { slot: "robe", element: "thuy" }),
          gearItem(2, { element: "tho", sockets }),
        ],
        gems: ["kim-1"],
      }),
    );
  }

  test("applies an element change to the ring of equipped gear", () => {
    const preview = previewElementChange(armed(), 0, "moc");
    const next = evaluateGearRing({ weapon: "moc", robe: "thuy", ...bare });
    expect(preview.isEquipped).toBe(true);
    expect(preview.currentRing).toEqual(worn);
    expect(preview.nextRing).toEqual(next);
    expect(preview.ringIfEquipped).toEqual(next);
  });

  test("keeps the worn ring when changing unequipped gear", () => {
    const preview = previewElementChange(withSpare([null]), 2, "moc");
    expect(preview.isEquipped).toBe(false);
    expect(preview.currentRing).toEqual(worn);
    expect(preview.nextRing).toEqual(worn);
    expect(preview.ringIfEquipped).toEqual(
      evaluateGearRing({ weapon: "moc", robe: "thuy", ...bare }),
    );
  });

  test("keeps the worn ring when socketing unequipped gear", () => {
    const ifWorn = evaluateGearRing({ weapon: "tho", robe: "thuy", ...bare });
    for (const preview of [
      previewSocketGem(withSpare([null]), 2, 0, "kim-1"),
      previewRemoveGem(withSpare(["kim-1"]), 2, 0),
    ]) {
      expect(preview.isEquipped).toBe(false);
      expect(preview.currentRing).toEqual(worn);
      expect(preview.nextRing).toEqual(worn);
      expect(preview.ringIfEquipped).toEqual(ifWorn);
    }
  });
});

describe("element swapping", () => {
  test("previews the ring without changing state", () => {
    const state = deepFreeze(armed());
    const snapshot = structuredClone(state);
    const preview = previewElementChange(state, 1, "moc");
    expect(preview).toMatchObject({
      cost: 90,
      changesUsed: 0,
      maxChanges: 3,
      canAfford: true,
      reason: null,
    });
    expect(preview.nextRing).not.toEqual(preview.currentRing);
    expect(state).toEqual(snapshot);
    expect(changeElement(state, 1, "moc").state.gear[1]!.element).toBe("moc");
  });

  test("allows three swaps costing 90, 150 and 220", () => {
    let state = armed();
    const costs: number[] = [];
    for (const element of ["moc", "hoa", "tho"] as const) {
      const result = changeElement(deepFreeze(state), 0, element);
      expect(result.ok).toBe(true);
      costs.push(state.gold - result.state.gold);
      state = result.state;
    }
    expect(costs).toEqual([90, 150, 220]);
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
    expect(canChangeElement(armed({ gold: 89 }), 0, "moc")).toEqual({
      ok: false,
      reason: "notEnoughGold",
      cost: 90,
    });
  });
});

describe("reforging", () => {
  test("offers a top-band pool line using only the forge stream", () => {
    const pool = REFORGE_POOL_SPECS.find(({ slot }) => slot === "weapon")!;
    for (let seed = 0; seed < 200; seed += 1) {
      const state = armed({ rng: seedRngStreamStates(seed) });
      const after = reforgeGear(state, 0).state;
      const offered = after.pendingReforge!.offeredStat;
      const line = pool.lines.find(({ stat }) => stat === offered.stat)!;
      expect(offered.value).toBeGreaterThanOrEqual(
        line.min + 0.3 * (line.max - line.min) - 1e-9,
      );
      expect(offered.value).toBeLessThanOrEqual(line.max);
      expect(changedStreams(state, after)).toEqual(["forge"]);
      expect(after.gear).toEqual(state.gear);
    }
  });

  test.each([
    ["weapon", "gear:thietKiem", "damagePct", 0.058, 0.1],
    ["robe", "gear:voBao", "maxHp", 23, 40],
    ["robe", "gear:voBao", "armor", 4, 6],
    ["robe", "gear:voBao", "lifeStealPct", 0.008, 0.015],
  ] as const)(
    "rolls %s %s %s across the whole top 70%% band",
    (slot, defId, stat, floor, ceiling) => {
      const state = armed({ gear: [gearItem(0, { defId, slot })] });
      const values = Array.from({ length: 600 }, (_unused, seed) => {
        const rng = seedRngStreamStates(seed);
        return reforgeGear({ ...state, rng }, 0).state.pendingReforge!
          .offeredStat;
      })
        .filter((offered) => offered.stat === stat)
        .map((offered) => offered.value);
      expect(Math.min(...values)).toBe(floor);
      expect(Math.max(...values)).toBe(ceiling);
    },
  );

  test("never offers the stat of the current line", () => {
    for (const { stat, min } of REFORGE_POOL_SPECS[0]!.lines) {
      const current = { stat, value: min };
      const state = armed({
        gear: [gearItem(0, { reforgedStat: current })],
      });
      for (let seed = 0; seed < 100; seed += 1) {
        const rng = seedRngStreamStates(seed);
        const pending = reforgeGear({ ...state, rng }, 0).state;
        expect(pending.pendingReforge!.offeredStat.stat).not.toBe(stat);
      }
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

  test("allows five reforges at 70 plus 30 per step", () => {
    let state = armed();
    const costs: number[] = [];
    for (let step = 0; step < 5; step += 1) {
      const result = reforgeGear(state, 0);
      costs.push(state.gold - result.state.gold);
      state = resolveReforge(result.state, "offered").state;
    }
    expect(costs).toEqual([70, 100, 130, 160, 190]);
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
    expect(canReforgeGear(armed({ gold: 69 }), 0)).toEqual({
      ok: false,
      reason: "notEnoughGold",
      cost: 70,
    });
    expect(canResolveReforge(armed())).toEqual({
      ok: false,
      reason: "invalidTarget",
    });
    expect(resolveReforge(armed(), "offered").ok).toBe(false);
  });

  test("reports uses and next cost while a reforge is pending", () => {
    expect(reforgeInfo(armed(), 0)).toEqual({
      used: 0,
      max: 5,
      nextCost: 70,
      hasPending: false,
      canReforge: true,
      reason: null,
    });
    const pending = reforgeGear(armed(), 0).state;
    expect(reforgeInfo(pending, 0)).toEqual({
      used: 1,
      max: 5,
      nextCost: 100,
      hasPending: true,
      canReforge: false,
      reason: "reforgePending",
    });
    expect(reforgeInfo(pending, 1)).toMatchObject({
      used: 0,
      nextCost: 70,
      hasPending: false,
      reason: "reforgePending",
    });
  });

  test("reports no next cost when an item cannot be reforged again", () => {
    const capped = armed({
      forgeCounters: { 0: { elementChanges: 0, reforges: 5 } },
    });
    expect(reforgeInfo(capped, 0)).toMatchObject({
      used: 5,
      nextCost: null,
      reason: "capReached",
    });
    const common = armed({
      gear: [gearItem(0, { rarity: "common", sockets: [] })],
    });
    for (const info of [reforgeInfo(common, 0), reforgeInfo(armed(), 9)]) {
      expect(info).toMatchObject({
        nextCost: null,
        canReforge: false,
        reason: "invalidTarget",
      });
    }
  });

  test("clears a pending reforge whose item is gone", () => {
    const pending = reforgeGear(armed(), 0).state;
    const orphaned = deepFreeze({ ...pending, gear: [] });
    for (const keep of ["current", "offered"] as const) {
      const result = resolveReforge(orphaned, keep);
      expect(result.state.pendingReforge).toBeNull();
      expect(result.events).toEqual([
        { type: "reforgeResolved", instanceId: 0, stat: null },
      ]);
    }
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
