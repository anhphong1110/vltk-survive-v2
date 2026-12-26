import { SAVE_SCHEMA_VERSION, type SaveSlot } from "../contracts/index.ts";
import { isCount, isRecord } from "./schema/guards.ts";

export type SaveMigration = (slot: SaveSlot, data: unknown) => unknown;

export type SaveMigrations = Readonly<Record<number, SaveMigration>>;

export const SAVE_MIGRATIONS: SaveMigrations = {};

export type MigrationResult =
  | {
      readonly status: "ok";
      readonly data: unknown;
      readonly migrated: boolean;
    }
  | { readonly status: "corrupt" }
  | { readonly status: "unsupported" };

export function migrateSave(
  slot: SaveSlot,
  envelope: unknown,
  migrations: SaveMigrations = SAVE_MIGRATIONS,
): MigrationResult {
  if (!isRecord(envelope) || !isCount(envelope.schemaVersion)) {
    return { status: "corrupt" };
  }
  const storedVersion = envelope.schemaVersion;
  if (storedVersion > SAVE_SCHEMA_VERSION) return { status: "unsupported" };
  let data = envelope.data;
  for (let from = storedVersion; from < SAVE_SCHEMA_VERSION; from += 1) {
    const migration = migrations[from];
    if (migration === undefined) return { status: "unsupported" };
    try {
      data = migration(slot, data);
    } catch {
      return { status: "corrupt" };
    }
  }
  return {
    status: "ok",
    data,
    migrated: storedVersion !== SAVE_SCHEMA_VERSION,
  };
}
