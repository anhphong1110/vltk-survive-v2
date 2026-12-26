import {
  SAVE_KEYS,
  SAVE_SCHEMA_VERSION,
  type HistorySave,
  type SaveDataBySlot,
  type SaveSlot,
  type StorageAdapter,
} from "../contracts/index.ts";
import {
  MAX_HISTORY_RUNS,
  SLOT_CODECS,
  newestRuns,
  type FallbackBySlot,
} from "./codecs.ts";
import { SAVE_MIGRATIONS, migrateSave, type SaveMigrations } from "./migrate.ts";

export type LoadResult<Slot extends SaveSlot> =
  | {
      readonly status: "loaded" | "migrated" | "repaired";
      readonly data: SaveDataBySlot[Slot];
    }
  | {
      readonly status: "empty" | "corrupt" | "unsupported" | "unavailable";
      readonly data: FallbackBySlot[Slot];
    };

export type SaveFailure = "invalid" | "quota" | "unavailable";

export type SaveResult =
  | { readonly ok: true }
  | { readonly ok: false; readonly reason: SaveFailure };

export interface SaveStore {
  load<Slot extends SaveSlot>(slot: Slot): LoadResult<Slot>;
  save<Slot extends SaveSlot>(
    slot: Slot,
    data: SaveDataBySlot[Slot],
  ): SaveResult;
  clear(slot: SaveSlot): SaveResult;
}

function failureOf(error: unknown): SaveFailure {
  const name = error instanceof Object && "name" in error ? error.name : "";
  return name === "QuotaExceededError" || name === "NS_ERROR_DOM_QUOTA_REACHED"
    ? "quota"
    : "unavailable";
}

function serialize(slot: SaveSlot, data: unknown): string | null {
  if (!SLOT_CODECS[slot].isValid(data)) return null;
  try {
    return JSON.stringify({ schemaVersion: SAVE_SCHEMA_VERSION, data });
  } catch {
    return null;
  }
}

class StorageSaveStore implements SaveStore {
  private readonly unpersisted = new Map<SaveSlot, string | null>();
  private readonly storage: StorageAdapter;
  private readonly migrations: SaveMigrations;

  constructor(storage: StorageAdapter, migrations: SaveMigrations) {
    this.storage = storage;
    this.migrations = migrations;
  }

  load<Slot extends SaveSlot>(slot: Slot): LoadResult<Slot> {
    const codec = SLOT_CODECS[slot];
    const fail = (
      status: "empty" | "corrupt" | "unsupported" | "unavailable",
    ): LoadResult<Slot> => ({ status, data: codec.fallback() });

    let text: string | null;
    try {
      text = this.read(slot);
    } catch {
      return fail("unavailable");
    }
    if (text === null) return fail("empty");

    let envelope: unknown;
    try {
      envelope = JSON.parse(text);
    } catch {
      return fail("corrupt");
    }
    const result = migrateSave(slot, envelope, this.migrations);
    if (result.status !== "ok") return fail(result.status);

    if (codec.isValid(result.data)) {
      const status = result.migrated ? "migrated" : "loaded";
      return { status, data: result.data };
    }
    const repaired = codec.repair(result.data);
    if (repaired === null) return fail("corrupt");
    return { status: "repaired", data: repaired };
  }

  save<Slot extends SaveSlot>(
    slot: Slot,
    data: SaveDataBySlot[Slot],
  ): SaveResult {
    if (slot === "history" && SLOT_CODECS.history.isValid(data)) {
      return this.saveHistory(newestRuns(data, MAX_HISTORY_RUNS));
    }
    return this.write(slot, data);
  }

  clear(slot: SaveSlot): SaveResult {
    try {
      this.storage.removeItem(SAVE_KEYS[slot]);
    } catch (error) {
      this.unpersisted.set(slot, null);
      return { ok: false, reason: failureOf(error) };
    }
    this.unpersisted.delete(slot);
    return { ok: true };
  }

  private read(slot: SaveSlot): string | null {
    const pending = this.unpersisted.get(slot);
    return pending !== undefined
      ? pending
      : this.storage.getItem(SAVE_KEYS[slot]);
  }

  private saveHistory(history: HistorySave): SaveResult {
    let kept = history;
    let result = this.write("history", kept);
    while (!result.ok && result.reason === "quota" && kept.runs.length > 1) {
      kept = newestRuns(kept, Math.floor(kept.runs.length / 2));
      result = this.write("history", kept);
    }
    return result;
  }

  private write(slot: SaveSlot, data: unknown): SaveResult {
    const text = serialize(slot, data);
    if (text === null) return { ok: false, reason: "invalid" };
    try {
      this.storage.setItem(SAVE_KEYS[slot], text);
    } catch (error) {
      this.unpersisted.set(slot, text);
      return { ok: false, reason: failureOf(error) };
    }
    this.unpersisted.delete(slot);
    return { ok: true };
  }
}

export function createSaveStore(
  storage: StorageAdapter,
  migrations: SaveMigrations = SAVE_MIGRATIONS,
): SaveStore {
  return new StorageSaveStore(storage, migrations);
}
