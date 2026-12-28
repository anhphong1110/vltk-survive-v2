import {
  RNG_STREAMS,
  seedRngStreamStates,
  type GearInstance,
  type RngStream,
  type RunState,
} from "../../src/contracts/index.ts";

export const SEED = 20261226;

export function gearItem(
  instanceId: number,
  overrides: Partial<GearInstance> = {},
): GearInstance {
  return {
    instanceId,
    defId: "gear:test",
    slot: "weapon",
    rarity: "rare",
    element: "kim",
    sockets: [null, null],
    ...overrides,
  };
}

export function runState(overrides: Partial<RunState> = {}): RunState {
  return {
    seed: SEED,
    phase: "shop",
    wave: 3,
    morphology: "standard",
    hero: {
      sectId: "huyenLoi",
      level: 3,
      xp: 0,
      hp: 100,
      activeSkills: [{ skillId: "lienLoi", level: 1, variantId: null }],
      buffSkills: [],
      unspentSkillPoints: 0,
    },
    gold: 10000,
    goldEarned: 10000,
    goldSpent: 0,
    relicId: null,
    manualIds: [],
    gear: [],
    nextGearInstanceId: 0,
    equipped: {
      weapon: null,
      robe: null,
      hat: null,
      boots: null,
      charm: null,
    },
    slotEnhance: { weapon: 0, robe: 0, hat: 0, boots: 0, charm: 0 },
    gems: [],
    potions: { lucDan: 0, tocDan: 0, tamDan: 0, huyetDan: 0, thietDan: 0 },
    forgeCounters: {},
    pendingReforge: null,
    pendingLevelUps: 0,
    levelUpOffer: null,
    manualOffer: null,
    routeOffer: null,
    routeChoices: [],
    eventOffer: null,
    pendingRest: false,
    seenEvents: [],
    eventLevels: 0,
    boons: { maxHp: 0, maxHpPct: 0 },
    freeUpgrades: {
      potions: { lucDan: 0, tocDan: 0, tamDan: 0, huyetDan: 0, thietDan: 0 },
      enhance: { weapon: 0, robe: 0, hat: 0, boots: 0, charm: 0 },
    },
    shop: null,
    waveResults: [],
    defeatedBy: null,
    rng: seedRngStreamStates(SEED),
    ...overrides,
  };
}

export function changedStreams(
  before: RunState,
  after: RunState,
): readonly RngStream[] {
  return RNG_STREAMS.filter(
    (stream) => before.rng[stream].join() !== after.rng[stream].join(),
  );
}

export function deepFreeze<T>(value: T): T {
  if (typeof value === "object" && value !== null) {
    for (const child of Object.values(value)) deepFreeze(child);
    Object.freeze(value);
  }
  return value;
}
