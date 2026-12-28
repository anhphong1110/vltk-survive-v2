import {
  BOSS_WAVES,
  SECTS,
  SECT_SPECS,
  type CodexSave,
  type HistorySave,
  type MetaSave,
  type RunHistoryEntry,
  type RunState,
  type SaveDataBySlot,
  type SaveSlot,
  type SettingsSave,
} from "../contracts/index.ts";
import { emptyJourney } from "../rules/journey.ts";
import {
  isEquippedGear,
  isGearDefId,
  isGearInstance,
  isRelicId,
  isSectId,
  isSkillId,
  isSkillLevel,
  isSkillVariantId,
  isSlotEnhance,
  isWave,
  isWaveResult,
} from "./schema/buildState.ts";
import {
  arrayOf,
  isBoolean,
  isCount,
  isFiniteNumber,
  isRecord,
  nullable,
  oneOf,
  optional,
  shape,
  type Guard,
  type Shape,
} from "./schema/guards.ts";
import { isEventId, isHostileKindId, isRunState } from "./schema/runState.ts";

export const MAX_HISTORY_RUNS = 50;

export interface SlotCodec<T, Fallback> {
  readonly isValid: Guard<T>;
  readonly repair: (value: unknown) => T | null;
  readonly fallback: () => Fallback;
}

const STARTER_SECTS = SECTS.filter(
  (sect) => SECT_SPECS[sect].unlockedByBossWave === null,
);

export function defaultMeta(): MetaSave {
  return {
    unlockedSects: [...STARTER_SECTS],
    unlockedRelics: [],
    highestBossWaveDefeated: 0,
  };
}

export function defaultSettings(): SettingsSave {
  return {
    masterVolume: 0.8,
    musicVolume: 0.6,
    sfxVolume: 0.8,
    graphicsQuality: "medium",
    autoAim: true,
    screenShake: true,
    muted: false,
  };
}

export function defaultCodex(): CodexSave {
  return { hostiles: [], gear: [], skills: [], events: [] };
}

export function defaultHistory(): HistorySave {
  return { runs: [] };
}

const isVolume = (value: unknown): value is number =>
  isFiniteNumber(value) && value >= 0 && value <= 1;

const metaFields: Shape<MetaSave> = {
  unlockedSects: arrayOf(isSectId),
  unlockedRelics: arrayOf(isRelicId),
  highestBossWaveDefeated: oneOf([0, ...BOSS_WAVES]),
};

const settingsFields: Shape<SettingsSave> = {
  masterVolume: isVolume,
  musicVolume: isVolume,
  sfxVolume: isVolume,
  graphicsQuality: oneOf(["low", "medium", "high"]),
  autoAim: isBoolean,
  gamepadAutoAim: optional(isBoolean),
  screenShake: isBoolean,
  reducedMotion: optional(isBoolean),
  showPerf: optional(isBoolean),
  muted: optional(isBoolean),
};

const codexFields: Shape<CodexSave> = {
  hostiles: arrayOf(isHostileKindId),
  gear: arrayOf(isGearDefId),
  skills: arrayOf(isSkillId),
  events: arrayOf(isEventId),
};

const isHistorySkill = shape<NonNullable<RunHistoryEntry["skills"]>[number]>({
  skillId: isSkillId,
  level: isSkillLevel,
  variantId: optional(nullable(isSkillVariantId)),
});

const isHistoryEntry = shape<RunHistoryEntry>({
  finishedAtMs: isFiniteNumber,
  seed: isCount,
  sectId: isSectId,
  victory: isBoolean,
  waveReached: isWave,
  equipped: isEquippedGear,
  gear: arrayOf(isGearInstance),
  slotEnhance: isSlotEnhance,
  waveResults: arrayOf(isWaveResult),
  skills: optional(arrayOf(isHistorySkill)),
});

export function newestRuns(history: HistorySave, limit: number): HistorySave {
  if (history.runs.length <= limit) return history;
  const kept = new Set(
    [...history.runs]
      .sort((a, b) => b.finishedAtMs - a.finishedAtMs)
      .slice(0, limit),
  );
  return { runs: history.runs.filter((run) => kept.has(run)) };
}

function salvageList(guard: Guard<unknown>, value: unknown): unknown {
  if (!Array.isArray(value)) return undefined;
  return value.filter((item) => guard([item]));
}

function repairFields<T extends object>(
  fields: Shape<T>,
  defaults: T,
  value: unknown,
): T | null {
  if (!isRecord(value)) return null;
  const repaired = { ...defaults } as Record<string, unknown>;
  for (const [key, guard] of Object.entries<Guard<unknown>>(fields)) {
    const raw = value[key];
    const candidate = guard(raw) ? raw : salvageList(guard, raw);
    if (candidate !== undefined && guard(candidate)) repaired[key] = candidate;
  }
  return repaired as T;
}

function recordCodec<T extends object>(
  fields: Shape<T>,
  fallback: () => T,
): SlotCodec<T, T> {
  return {
    isValid: shape(fields),
    repair: (value) => repairFields(fields, fallback(), value),
    fallback,
  };
}

const metaCodec: SlotCodec<MetaSave, MetaSave> = {
  ...recordCodec(metaFields, defaultMeta),
  repair: (value) => {
    const meta = repairFields(metaFields, defaultMeta(), value);
    if (meta === null) return null;
    const unlocked = new Set([...STARTER_SECTS, ...meta.unlockedSects]);
    return { ...meta, unlockedSects: [...unlocked] };
  },
};

const historyCodec: SlotCodec<HistorySave, HistorySave> = {
  isValid: shape<HistorySave>({ runs: arrayOf(isHistoryEntry) }),
  repair: (value) =>
    isRecord(value) && Array.isArray(value.runs)
      ? { runs: value.runs.filter(isHistoryEntry) }
      : null,
  fallback: defaultHistory,
};

function withSinkDefaults(spent: unknown): unknown {
  return isRecord(spent) ? { event: 0, ...spent } : spent;
}

function withBankedPoints(
  state: Record<string, unknown>,
): Record<string, unknown> {
  const { hero, levelUpOffer } = state;
  if (!isRecord(hero)) return state;
  const pending = isCount(state.pendingLevelUps) ? state.pendingLevelUps : 0;
  const stored = isCount(hero.unspentSkillPoints)
    ? hero.unspentSkillPoints
    : null;
  const legacyPhase = state.phase === "levelUp";
  const offer = legacyPhase && isRecord(levelUpOffer) ? levelUpOffer : null;
  const unspentSkillPoints = legacyPhase
    ? (stored ?? 0) + Math.max(pending, offer === null ? 0 : 1)
    : (stored ?? pending);
  return {
    ...state,
    hero: {
      reserveActiveSkills: [],
      reserveBuffSkills: [],
      ...hero,
      unspentSkillPoints,
    },
    phase: legacyPhase ? (offer?.resumePhase ?? "pathMap") : state.phase,
    levelUpOffer: null,
    pendingLevelUps: 0,
  };
}

function withRunDefaults(value: unknown): RunState | null {
  if (!isRecord(value)) return null;
  const { pendingRest, seenEvents, eventLevels, boons, freeUpgrades } =
    emptyJourney();
  const repaired = withBankedPoints({
    pendingRest,
    seenEvents,
    eventLevels,
    boons,
    freeUpgrades,
    ...value,
    ...("goldSpentBySink" in value && {
      goldSpentBySink: withSinkDefaults(value.goldSpentBySink),
    }),
  });
  return isRunState(repaired) ? repaired : null;
}

export interface FallbackBySlot {
  readonly meta: MetaSave;
  readonly settings: SettingsSave;
  readonly codex: CodexSave;
  readonly history: HistorySave;
  readonly runInProgress: null;
}

export type SlotCodecs = {
  readonly [Slot in SaveSlot]: SlotCodec<
    SaveDataBySlot[Slot],
    FallbackBySlot[Slot]
  >;
};

export const SLOT_CODECS: SlotCodecs = {
  meta: metaCodec,
  settings: recordCodec(settingsFields, defaultSettings),
  codex: recordCodec(codexFields, defaultCodex),
  history: historyCodec,
  runInProgress: {
    isValid: isRunState,
    repair: withRunDefaults,
    fallback: () => null,
  },
};
