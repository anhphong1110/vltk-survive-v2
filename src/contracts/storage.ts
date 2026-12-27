import type { HostileKindId } from "./enemies.ts";
import type {
  EquippedGear,
  GearDefId,
  GearInstance,
  RelicId,
  SlotEnhance,
} from "./gear.ts";
import type { EventId } from "./routes.ts";
import type { RunState, StageElapsed, WaveResult } from "./run.ts";
import type { SectId, SkillId, SkillVariantId } from "./skills.ts";

export interface StorageAdapter {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export const SAVE_SCHEMA_VERSION = 1;

export const SAVE_KEYS = {
  meta: "vltk2.meta",
  settings: "vltk2.settings",
  codex: "vltk2.codex",
  history: "vltk2.history",
  runInProgress: "vltk2.runInProgress",
} as const;
export type SaveSlot = keyof typeof SAVE_KEYS;
export type SaveKey = (typeof SAVE_KEYS)[SaveSlot];

export interface MetaSave {
  readonly unlockedSects: readonly SectId[];
  readonly unlockedRelics: readonly RelicId[];
  readonly highestBossWaveDefeated: number;
}

export interface SettingsSave {
  readonly masterVolume: number;
  readonly musicVolume: number;
  readonly sfxVolume: number;
  readonly graphicsQuality: "low" | "medium" | "high";
  readonly autoAim: boolean;
  readonly gamepadAutoAim?: boolean;
  readonly screenShake: boolean;
  readonly reducedMotion?: boolean;
  readonly showPerf?: boolean;
  readonly muted?: boolean;
}

export interface CodexSave {
  readonly hostiles: readonly HostileKindId[];
  readonly gear: readonly GearDefId[];
  readonly skills: readonly SkillId[];
  readonly events: readonly EventId[];
}

export interface RunHistoryEntry {
  readonly finishedAtMs: number;
  readonly seed: number;
  readonly sectId: SectId;
  readonly victory: boolean;
  readonly waveReached: number;
  readonly equipped: EquippedGear;
  readonly gear: readonly GearInstance[];
  readonly slotEnhance: SlotEnhance;
  readonly waveResults: readonly WaveResult[];
  readonly defeatedStage?: StageElapsed;
  readonly skills?: readonly {
    readonly skillId: SkillId;
    readonly level: number;
    readonly variantId?: SkillVariantId | null;
  }[];
}

export interface HistorySave {
  readonly runs: readonly RunHistoryEntry[];
}

export interface SaveDataBySlot {
  readonly meta: MetaSave;
  readonly settings: SettingsSave;
  readonly codex: CodexSave;
  readonly history: HistorySave;
  readonly runInProgress: RunState;
}

export interface SaveEnvelope<Slot extends SaveSlot> {
  readonly schemaVersion: typeof SAVE_SCHEMA_VERSION;
  readonly data: SaveDataBySlot[Slot];
}
