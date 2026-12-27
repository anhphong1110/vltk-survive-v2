import type {
  RunHistoryEntry,
  SectId,
  WaveResult,
} from "../../src/contracts/index.ts";
import { SAVE_KEYS, SAVE_SCHEMA_VERSION } from "../../src/contracts/index.ts";
import { createSaveStore, MemoryStorageAdapter } from "../../src/save/index.ts";
import {
  createGameContent,
  createSimulatedGear,
  Run,
} from "../../src/sim/index.ts";
import { gear, inventoryWith } from "./inventory.fixtures.ts";

export function createRun(seed = 3, sectId: SectId = "huyenLoi"): Run {
  const content = createGameContent();
  const loadout = createSimulatedGear(content);
  return new Run({ seed, content, loadout, sectId });
}

export function waveResult(
  wave: number,
  clearSeconds: number,
  extra: Partial<WaveResult> = {},
): WaveResult {
  return {
    wave,
    morphology: "standard",
    clearSeconds,
    damageTaken: 0,
    damageBySkill: {},
    goldEarned: 100,
    ...extra,
  } as WaveResult;
}

export const SWORD = gear(1, "gear:thietKiem", "kim", "rare");

export function historyEntry(
  finishedAtMs: number,
  extra: Partial<RunHistoryEntry> = {},
): RunHistoryEntry {
  const { equipped, slotEnhance, gear: items } = inventoryWith([SWORD]);
  return {
    finishedAtMs,
    seed: finishedAtMs * 10,
    sectId: "huyenLoi",
    victory: false,
    waveReached: 7,
    equipped,
    gear: items,
    slotEnhance,
    waveResults: [waveResult(1, 30), waveResult(2, 50)],
    ...extra,
  };
}

export function storeWith(
  slot: keyof typeof SAVE_KEYS,
  data: unknown,
  storage = new MemoryStorageAdapter(),
) {
  storage.setItem(
    SAVE_KEYS[slot],
    JSON.stringify({ schemaVersion: SAVE_SCHEMA_VERSION, data }),
  );
  return createSaveStore(storage);
}
