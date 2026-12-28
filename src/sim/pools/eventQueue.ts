import type {
  SimEvent,
  SimEventQueue,
  SimEventType,
} from "../../contracts/simEvents.ts";

type Writable<T> = { -readonly [Key in keyof T]: T[Key] };

export type EventRecord<Type extends SimEventType> = Writable<
  Extract<SimEvent, { type: Type }>
>;

const BLANK_EVENTS: {
  readonly [Type in SimEventType]: () => EventRecord<Type>;
} = {
  enemySpawned: () => ({
    type: "enemySpawned",
    enemyUid: 0,
    kindId: "enemy:none",
    x: 0,
    z: 0,
  }),
  enemyDamaged: () => ({
    type: "enemyDamaged",
    enemyUid: 0,
    amount: 0,
    critical: false,
    element: "kim",
    skillId: null,
    x: 0,
    z: 0,
  }),
  enemyKilled: () => ({
    type: "enemyKilled",
    enemyUid: 0,
    kindId: "enemy:none",
    elite: false,
    x: 0,
    z: 0,
  }),
  affixTriggered: () => ({
    type: "affixTriggered",
    enemyUid: 0,
    affixId: "tanKhi",
    x: 0,
    z: 0,
  }),
  bossPhaseChanged: () => ({
    type: "bossPhaseChanged",
    enemyUid: 0,
    bossId: "traiChuHacLam",
    phaseIndex: 0,
    element: "kim",
  }),
  telegraphStarted: () => ({
    type: "telegraphStarted",
    telegraphUid: 0,
    sourceUid: 0,
    durationSeconds: 0,
    x: 0,
    z: 0,
  }),
  telegraphResolved: () => ({
    type: "telegraphResolved",
    telegraphUid: 0,
    hitHero: false,
    x: 0,
    z: 0,
  }),
  skillPhaseStarted: () => ({
    type: "skillPhaseStarted",
    skillId: "lienLoi",
    phase: "windup",
    x: 0,
    z: 0,
    facingRadians: 0,
    targetX: 0,
    targetZ: 0,
    radiusScale: 1,
    coneHalfAngleRadians: 0,
    range: 0,
  }),
  skillStrikeLanded: () => ({
    type: "skillStrikeLanded",
    skillId: "lienLoi",
    x: 0,
    z: 0,
    radiusScale: 1,
  }),
  buffStarted: () => ({
    type: "buffStarted",
    skillId: "hoTheLoiCuong",
    radiusScale: 1,
  }),
  buffEnded: () => ({ type: "buffEnded", skillId: "hoTheLoiCuong" }),
  legendaryTriggered: () => ({
    type: "legendaryTriggered",
    effectId: "canLongVan",
    x: 0,
    z: 0,
  }),
  heroDashed: () => ({ type: "heroDashed", x: 0, z: 0 }),
  heroDamaged: () => ({
    type: "heroDamaged",
    amount: 0,
    absorbedByShield: 0,
    sourceUid: 0,
    source: "normal",
  }),
  heroHealed: () => ({ type: "heroHealed", amount: 0 }),
  heroShieldBroken: () => ({ type: "heroShieldBroken" }),
  heroDied: () => ({ type: "heroDied", killedBy: null }),
  pickupCollected: () => ({
    type: "pickupCollected",
    kind: "xp",
    rarityIndex: 0,
    amount: 0,
    x: 0,
    z: 0,
  }),
  subWaveStarted: () => ({
    type: "subWaveStarted",
    subWaveIndex: 0,
    subWaveCount: 1,
    spawnAngleRadians: 0,
  }),
  waveCleared: () => ({ type: "waveCleared", clearSeconds: 0 }),
};

const DEFAULT_POOL_SIZE = 64;

const POOL_SIZES: Partial<Record<SimEventType, number>> = {
  enemyDamaged: 512,
  enemyKilled: 128,
  enemySpawned: 128,
  skillPhaseStarted: 128,
  pickupCollected: 256,
};

interface RecordPool {
  readonly records: SimEvent[];
  used: number;
}

export class EventQueue implements SimEventQueue {
  private readonly pools = new Map<SimEventType, RecordPool>();
  private readonly queued: SimEvent[] = [];
  private size = 0;

  constructor() {
    for (const type of Object.keys(BLANK_EVENTS) as SimEventType[]) {
      const create = BLANK_EVENTS[type];
      const length = POOL_SIZES[type] ?? DEFAULT_POOL_SIZE;
      this.pools.set(type, {
        records: Array.from({ length }, () => create()),
        used: 0,
      });
    }
    for (const pool of this.pools.values()) {
      for (const record of pool.records) this.queued.push(record);
    }
  }

  get length(): number {
    return this.size;
  }

  at(index: number): SimEvent {
    if (index < 0 || index >= this.size) {
      throw new RangeError(`No event at index ${index}`);
    }
    return this.queued[index]!;
  }

  emit<Type extends SimEventType>(type: Type): EventRecord<Type> {
    const pool = this.pools.get(type)!;
    if (pool.used >= pool.records.length) {
      pool.records.push(BLANK_EVENTS[type]());
    }
    const record = pool.records[pool.used]!;
    pool.used += 1;
    this.queued[this.size] = record;
    this.size += 1;
    return record as EventRecord<Type>;
  }

  clear(): void {
    this.size = 0;
    this.pools.forEach(resetPool);
  }
}

function resetPool(pool: RecordPool): void {
  pool.used = 0;
}
