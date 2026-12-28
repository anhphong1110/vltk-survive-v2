import {
  BOSSES,
  DENSITY_MORPHOLOGIES,
  EVENTS,
  GEAR_SLOTS,
  GOLD_SINKS,
  POTIONS,
  ROUTE_NODE_TYPES,
  RUN_PHASES,
  isRngStreamStates,
  type BossId,
  type EventOffer,
  type ForgeCounters,
  type FreeUpgrades,
  type HeroState,
  type LevelUpOffer,
  type LevelUpOption,
  type PendingReforge,
  type RouteBranch,
  type RouteChoice,
  type RouteOffer,
  type RunBoons,
  type RunState,
  type ShopOffer,
  type ShopState,
} from "../../contracts/index.ts";
import {
  isEquippedGear,
  isGearInstance,
  isGemId,
  isLearnedActiveSkill,
  isLearnedBuffSkill,
  isManualId,
  isMorphology,
  isRelicId,
  isSectId,
  isSkillId,
  isSkillLevel,
  isSkillVariantId,
  isSlotEnhance,
  isStatLine,
  isWave,
  isWaveResult,
} from "./buildState.ts";
import {
  arrayOf,
  dictionaryOf,
  either,
  isBoolean,
  isCount,
  isFiniteNumber,
  isRecord,
  nullable,
  oneOf,
  optional,
  prefixed,
  recordOf,
  shape,
  type Guard,
} from "./guards.ts";

export const isEventId = oneOf(EVENTS);
export const isHostileKindId = either(
  prefixed("enemy:"),
  oneOf<BossId>(BOSSES),
);

const isHeroState = shape<HeroState>({
  sectId: isSectId,
  level: isCount,
  xp: isFiniteNumber,
  hp: isFiniteNumber,
  activeSkills: arrayOf(isLearnedActiveSkill),
  buffSkills: arrayOf(isLearnedBuffSkill),
  unspentSkillPoints: isCount,
  reserveActiveSkills: optional(arrayOf(isLearnedActiveSkill)),
  reserveBuffSkills: optional(arrayOf(isLearnedBuffSkill)),
});

const isLevelUpOption: Guard<LevelUpOption> = (
  value,
): value is LevelUpOption => {
  if (!isRecord(value)) return false;
  switch (value.kind) {
    case "learn":
      return isSkillId(value.skillId);
    case "upgrade":
      return isSkillId(value.skillId) && isSkillLevel(value.toLevel);
    case "variant":
      return isSkillVariantId(value.variantId);
    default:
      return false;
  }
};

const isLevelUpOffer = shape<LevelUpOffer>({
  options: arrayOf(isLevelUpOption),
  resumePhase: oneOf([
    "combat",
    "manual",
    "pathMap",
    "event",
    "rest",
    "shop",
    "forge",
  ]),
});

const isShopOffer: Guard<ShopOffer> = (value): value is ShopOffer => {
  if (!isRecord(value)) return false;
  if (!isFiniteNumber(value.price) || !isBoolean(value.sold)) return false;
  if (value.kind === "gear") return isGearInstance(value.gear);
  return value.kind === "gem" && isGemId(value.gemId);
};

const isShopState = shape<ShopState>({
  offers: arrayOf(isShopOffer),
  rerollCount: isCount,
});

const isRouteBranch = shape<RouteBranch>({
  morphology: oneOf(DENSITY_MORPHOLOGIES),
  nodeTypes: arrayOf(oneOf(ROUTE_NODE_TYPES)),
});

const isRouteOffer = shape<RouteOffer>({
  afterWave: isWave,
  branches: (value): value is RouteOffer["branches"] =>
    Array.isArray(value) && value.length === 2 && value.every(isRouteBranch),
});

const isRouteChoice = shape<RouteChoice>({
  afterWave: isWave,
  branch: isRouteBranch,
});

const isEventOffer = shape<EventOffer>({
  eventId: isEventId,
  optionCount: isCount,
});

const isRunBoons = shape<RunBoons>({
  maxHp: isFiniteNumber,
  maxHpPct: isFiniteNumber,
});

const isFreeUpgrades = shape<FreeUpgrades>({
  potions: recordOf(POTIONS, isCount),
  enhance: recordOf(GEAR_SLOTS, isCount),
});

const isForgeCounters = shape<ForgeCounters>({
  elementChanges: isCount,
  reforges: isCount,
});

const isPendingReforge = shape<PendingReforge>({
  instanceId: isCount,
  offeredStat: isStatLine,
});

const isInstanceKey = (value: unknown): value is string =>
  typeof value === "string" && /^\d+$/.test(value);

export const isRunState = shape<RunState>({
  seed: isCount,
  phase: oneOf(RUN_PHASES),
  wave: isWave,
  morphology: isMorphology,
  hero: isHeroState,
  gold: isFiniteNumber,
  goldEarned: isFiniteNumber,
  goldSpent: isFiniteNumber,
  goldSpentBySink: optional(recordOf(GOLD_SINKS, isFiniteNumber)),
  encounteredHostiles: optional(arrayOf(isHostileKindId)),
  relicId: nullable(isRelicId),
  manualIds: arrayOf(isManualId),
  gear: arrayOf(isGearInstance),
  nextGearInstanceId: isCount,
  equipped: isEquippedGear,
  slotEnhance: isSlotEnhance,
  gems: arrayOf(isGemId),
  potions: recordOf(POTIONS, isCount),
  forgeCounters: dictionaryOf(isInstanceKey, isForgeCounters),
  pendingReforge: nullable(isPendingReforge),
  pendingLevelUps: isCount,
  levelUpOffer: nullable(isLevelUpOffer),
  manualOffer: nullable(arrayOf(isManualId)),
  routeOffer: nullable(isRouteOffer),
  routeChoices: arrayOf(isRouteChoice),
  eventOffer: nullable(isEventOffer),
  pendingRest: isBoolean,
  seenEvents: arrayOf(isEventId),
  eventLevels: isCount,
  boons: isRunBoons,
  freeUpgrades: isFreeUpgrades,
  shop: nullable(isShopState),
  waveResults: arrayOf(isWaveResult),
  defeatedBy: nullable(isHostileKindId),
  rng: isRngStreamStates,
});
