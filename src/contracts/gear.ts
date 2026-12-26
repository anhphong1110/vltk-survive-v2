import type { ElementId } from "./elements.ts";
import type { SkillTag } from "./skills.ts";
import type { StatLine } from "./stats.ts";
import type { ZoneId } from "./waves.ts";

export const GEAR_SLOTS = ["weapon", "robe", "hat", "boots", "charm"] as const;
export type GearSlot = (typeof GEAR_SLOTS)[number];

export const GEAR_RARITIES = [
  "common",
  "uncommon",
  "rare",
  "legendary",
] as const;
export type GearRarity = (typeof GEAR_RARITIES)[number];

export interface RaritySpec {
  readonly statMultiplier: number;
  readonly minSockets: number;
  readonly maxSockets: number;
  readonly hasReforgeLine: boolean;
  readonly firstZoneDropRate: number;
  readonly lastZoneDropRate: number;
}

export const RARITY_SPECS: Readonly<Record<GearRarity, RaritySpec>> = {
  common: {
    statMultiplier: 1,
    minSockets: 0,
    maxSockets: 0,
    hasReforgeLine: false,
    firstZoneDropRate: 0.7,
    lastZoneDropRate: 0.1,
  },
  uncommon: {
    statMultiplier: 1.25,
    minSockets: 1,
    maxSockets: 1,
    hasReforgeLine: true,
    firstZoneDropRate: 0.25,
    lastZoneDropRate: 0.35,
  },
  rare: {
    statMultiplier: 1.5,
    minSockets: 1,
    maxSockets: 2,
    hasReforgeLine: true,
    firstZoneDropRate: 0.05,
    lastZoneDropRate: 0.38,
  },
  legendary: {
    statMultiplier: 1.75,
    minSockets: 2,
    maxSockets: 2,
    hasReforgeLine: true,
    firstZoneDropRate: 0,
    lastZoneDropRate: 0.17,
  },
};

export const RARE_SOCKETS_BY_ZONE: Readonly<Record<ZoneId, number>> = {
  1: 1,
  2: 1,
  3: 2,
  4: 2,
};

export const SHIELD_BREAK_STUN_CAP_SECONDS = 0.8;

export const LEGENDARY_MIN_WAVE = 10;

export const CAN_LONG_VAN_LIMITS = {
  extraHits: 2,
  damagePct: 0.3,
  cooldownSeconds: 2.5,
  maxTriggersPerCast: 1,
} as const;
export const UNG_CUOI_GIO_COOLDOWN_SECONDS = 5;
export const DOAN_HON_DAO_TRIGGER_TAGS: readonly SkillTag[] = [
  "projectile",
  "boomerang",
  "strike",
  "nova",
];

export const GEM_TIERS = [1, 2, 3] as const;
export type GemTier = (typeof GEM_TIERS)[number];
export type GemId = `${ElementId}-${GemTier}`;

export function gemId(element: ElementId, tier: GemTier): GemId {
  return `${element}-${tier}`;
}

export const GEAR_SETS = ["thienLoi", "huyenVu"] as const;
export type GearSetId = (typeof GEAR_SETS)[number];
export const SET_BONUS_PIECES = [2, 4] as const;
export type SetBonusPieces = (typeof SET_BONUS_PIECES)[number];
export type SetBonusId = `${GearSetId}-${SetBonusPieces}`;

export const LEGENDARY_EFFECTS = [
  "canLongVan",
  "doanHonDao",
  "giapVayDong",
  "huyetTamY",
  "muLongHac",
  "voAnhQuan",
  "ungCuoiGio",
  "hanBangLy",
  "ngocBoiSongNgu",
  "amDuongBoi",
] as const;
export type LegendaryEffectId = (typeof LEGENDARY_EFFECTS)[number];

export const LEGENDARY_EFFECT_SLOTS: Readonly<
  Record<LegendaryEffectId, GearSlot>
> = {
  canLongVan: "weapon",
  doanHonDao: "weapon",
  giapVayDong: "robe",
  huyetTamY: "robe",
  muLongHac: "hat",
  voAnhQuan: "hat",
  ungCuoiGio: "boots",
  hanBangLy: "boots",
  ngocBoiSongNgu: "charm",
  amDuongBoi: "charm",
};

export type GearDefId = `gear:${string}`;
export type GearInstanceId = number;

export interface TagBonus {
  readonly tag: SkillTag;
  readonly effectPct: number;
}

export interface GearDef {
  readonly defId: GearDefId;
  readonly slot: GearSlot;
  readonly rarities: readonly GearRarity[];
  readonly baseStats: readonly StatLine[];
  readonly hiddenStat: StatLine;
  readonly setId: GearSetId | null;
  readonly tagPassive: TagBonus | null;
  readonly legendaryEffectId: LegendaryEffectId | null;
}

export interface GearInstance {
  readonly instanceId: GearInstanceId;
  readonly defId: GearDefId;
  readonly slot: GearSlot;
  readonly rarity: GearRarity;
  readonly element: ElementId;
  readonly sockets: readonly (GemId | null)[];
  readonly reforgedStat?: StatLine;
  readonly reforgeCount?: number;
  readonly elementChangeCount?: number;
}

export type EnhanceLevel = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;
export const MAX_ENHANCE_LEVEL = 8;
export type SlotEnhance = Readonly<Record<GearSlot, EnhanceLevel>>;
export type EquippedGear = Readonly<Record<GearSlot, GearInstanceId | null>>;

export type RingState = "open" | "closed" | "locked";
export type RingBonusId = "tamTai" | "vienMan";

export interface RingEvaluation {
  readonly slots: Readonly<Record<GearSlot, RingState>>;
  readonly hiddenStatScale: Readonly<Record<GearSlot, number>>;
  readonly openCount: number;
  readonly lockedCount: number;
  readonly bonus: RingBonusId | null;
}

export const RING_OPEN_HIDDEN_SCALE = 1;
export const RING_CLOSED_HIDDEN_SCALE = 0;
export const RING_LOCKED_HIDDEN_SCALE = 0;
export const RING_LOCKED_PREVIOUS_SCALE = 0.5;

export interface RingBonusSpec {
  readonly minOpen: number;
  readonly damageMultiplier: number;
  readonly disadvantageDamageDealt: number;
  readonly disadvantageDamageTaken: number;
}

export const RING_BONUSES: Readonly<Record<RingBonusId, RingBonusSpec>> = {
  tamTai: {
    minOpen: 3,
    damageMultiplier: 1.05,
    disadvantageDamageDealt: 0.85,
    disadvantageDamageTaken: 1.2,
  },
  vienMan: {
    minOpen: 5,
    damageMultiplier: 1.12,
    disadvantageDamageDealt: 0.925,
    disadvantageDamageTaken: 1.1,
  },
};

export type RelicId = `relic:${string}`;
export type ManualId = `manual:${string}`;
