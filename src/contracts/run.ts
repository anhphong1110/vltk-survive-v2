import type { PotionCounts } from "./economy.ts";
import type { HostileKindId } from "./enemies.ts";
import type {
  EquippedGear,
  GearInstance,
  GearInstanceId,
  GearSlot,
  GemId,
  ManualId,
  RelicId,
  SlotEnhance,
} from "./gear.ts";
import type { HeroState } from "./hero.ts";
import type { RngStreamStates } from "./rng.ts";
import type {
  EventId,
  EventOffer,
  RouteChoice,
  RouteOffer,
} from "./routes.ts";
import type { SectId, SkillId, SkillLevel, SkillVariantId } from "./skills.ts";
import type { StatLine } from "./stats.ts";
import type { WaveMorphology } from "./waves.ts";

export const APP_SCREENS = [
  "title",
  "codex",
  "history",
  "settings",
  "sectSelect",
  "run",
  "results",
] as const;
export type AppScreen = (typeof APP_SCREENS)[number];

export const RUN_OVERLAYS = [
  "pause",
  "settings",
  "inventory",
  "debug",
] as const;
export type RunOverlay = (typeof RUN_OVERLAYS)[number];

export const RUN_PHASES = [
  "combat",
  "levelUp",
  "manual",
  "pathMap",
  "event",
  "rest",
  "shop",
  "forge",
  "victory",
  "gameOver",
] as const;
export type RunPhase = (typeof RUN_PHASES)[number];

export const RUN_PHASE_TRANSITIONS: Readonly<
  Record<RunPhase, readonly RunPhase[]>
> = {
  combat: ["levelUp", "manual", "pathMap", "shop", "victory", "gameOver"],
  levelUp: ["combat", "manual", "pathMap", "event", "rest", "shop"],
  manual: ["pathMap"],
  pathMap: ["event", "rest", "shop"],
  event: ["levelUp", "rest", "shop"],
  rest: ["shop"],
  shop: ["forge", "combat"],
  forge: ["shop", "combat"],
  victory: [],
  gameOver: [],
};

export function canTransition(from: RunPhase, to: RunPhase): boolean {
  return RUN_PHASE_TRANSITIONS[from].includes(to);
}

export type LevelUpOption =
  | { readonly kind: "learn"; readonly skillId: SkillId }
  | {
      readonly kind: "upgrade";
      readonly skillId: SkillId;
      readonly toLevel: SkillLevel;
    }
  | { readonly kind: "variant"; readonly variantId: SkillVariantId };

export interface LevelUpOffer {
  readonly options: readonly LevelUpOption[];
  readonly resumePhase: Exclude<RunPhase, "levelUp" | "victory" | "gameOver">;
}

export type ShopOffer =
  | {
      readonly kind: "gear";
      readonly gear: GearInstance;
      readonly price: number;
      readonly sold: boolean;
    }
  | {
      readonly kind: "gem";
      readonly gemId: GemId;
      readonly price: number;
      readonly sold: boolean;
    };

export interface ShopState {
  readonly offers: readonly ShopOffer[];
  readonly rerollCount: number;
}

export interface ForgeCounters {
  readonly elementChanges: number;
  readonly reforges: number;
}

export interface PendingReforge {
  readonly instanceId: GearInstanceId;
  readonly offeredStat: StatLine;
}

export const DAMAGE_SOURCES = ["normal", "elite", "affix", "boss"] as const;
export type DamageSource = (typeof DAMAGE_SOURCES)[number];
export type DamageTakenBySource = Readonly<Record<DamageSource, number>>;

export const GOLD_SINKS = [
  "gear",
  "enhance",
  "gem",
  "potion",
  "reforge",
  "event",
] as const;
export type GoldSink = (typeof GOLD_SINKS)[number];
export type GoldSpentBySink = Readonly<Record<GoldSink, number>>;

export interface StageElapsed {
  readonly wave: number;
  readonly seconds: number;
}

export interface WaveResult {
  readonly wave: number;
  readonly morphology: WaveMorphology;
  readonly clearSeconds: number;
  readonly goldEarned: number;
  readonly damageTaken: number;
  readonly damageBySkill: Readonly<Partial<Record<SkillId, number>>>;
  readonly damageTakenBySource?: DamageTakenBySource;
}

export interface RunBoons {
  readonly maxHp: number;
  readonly maxHpPct: number;
}

export interface FreeUpgrades {
  readonly potions: PotionCounts;
  readonly enhance: Readonly<Record<GearSlot, number>>;
}

export interface RunState {
  readonly seed: number;
  readonly phase: RunPhase;
  readonly wave: number;
  readonly morphology: WaveMorphology;
  readonly hero: HeroState;
  readonly gold: number;
  readonly goldEarned: number;
  readonly goldSpent: number;
  readonly goldSpentBySink?: GoldSpentBySink;
  readonly encounteredHostiles?: readonly HostileKindId[];
  readonly relicId: RelicId | null;
  readonly manualIds: readonly ManualId[];
  readonly gear: readonly GearInstance[];
  readonly nextGearInstanceId: GearInstanceId;
  readonly equipped: EquippedGear;
  readonly slotEnhance: SlotEnhance;
  readonly gems: readonly GemId[];
  readonly potions: PotionCounts;
  readonly forgeCounters: Readonly<Record<GearInstanceId, ForgeCounters>>;
  readonly pendingReforge: PendingReforge | null;
  readonly pendingLevelUps: number;
  readonly levelUpOffer: LevelUpOffer | null;
  readonly manualOffer: readonly ManualId[] | null;
  readonly routeOffer: RouteOffer | null;
  readonly routeChoices: readonly RouteChoice[];
  readonly eventOffer: EventOffer | null;
  readonly pendingRest: boolean;
  readonly seenEvents: readonly EventId[];
  readonly eventLevels: number;
  readonly boons: RunBoons;
  readonly freeUpgrades: FreeUpgrades;
  readonly shop: ShopState | null;
  readonly waveResults: readonly WaveResult[];
  readonly defeatedBy: HostileKindId | null;
  readonly rng: RngStreamStates;
}

export type RunJourney = Pick<
  RunState,
  | "manualIds"
  | "routeOffer"
  | "routeChoices"
  | "eventOffer"
  | "pendingRest"
  | "seenEvents"
  | "eventLevels"
  | "boons"
  | "freeUpgrades"
>;

export type RunInventory = Pick<
  RunState,
  | "gear"
  | "nextGearInstanceId"
  | "equipped"
  | "slotEnhance"
  | "gems"
  | "potions"
  | "forgeCounters"
>;

export interface RunSetup {
  readonly seed: number;
  readonly sectId: SectId;
  readonly relicId: RelicId | null;
}

export type CreateRun = (setup: RunSetup) => RunState;
