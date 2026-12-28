import {
  MAX_ACTIVE_ENEMIES,
  MAX_ACTIVE_FIELDS,
  MAX_ACTIVE_PICKUPS,
  MAX_ACTIVE_PROJECTILES,
  MAX_ACTIVE_TELEGRAPHS,
} from "./constants.ts";
import type { HostileKindId } from "./enemies.ts";
import type { LegendaryEffectId } from "./gear.ts";
import { MAX_ACTIVE_SKILL_SLOTS, MAX_BUFF_SKILL_SLOTS } from "./skills.ts";
import type { SkillId } from "./skills.ts";

export const ENTITY_FLAGS = {
  elite: 1 << 0,
  boss: 1 << 1,
  windup: 1 << 2,
  slowed: 1 << 3,
  burning: 1 << 4,
  bleeding: 1 << 5,
  shielded: 1 << 6,
  stunned: 1 << 7,
  recentlyHit: 1 << 8,
} as const;
export type EntityFlag = keyof typeof ENTITY_FLAGS;

export type HazardKindId =
  | "hazard:stake"
  | "hazard:fire"
  | "hazard:ice"
  | `hazard:${string}`;

export type EffectKindId =
  | SkillId
  | HostileKindId
  | LegendaryEffectId
  | HazardKindId;

export interface EntityBuffer {
  count: number;
  readonly capacity: number;
  readonly uid: Uint32Array;
  readonly kindIndex: Uint16Array;
  readonly elementIndex: Uint8Array;
  readonly x: Float32Array;
  readonly z: Float32Array;
  readonly facingRadians: Float32Array;
}

export interface MovingEntityBuffer extends EntityBuffer {
  readonly previousX: Float32Array;
  readonly previousZ: Float32Array;
  readonly radius: Float32Array;
}

export interface EnemyBuffer extends MovingEntityBuffer {
  readonly hpRatio: Float32Array;
  readonly affixMask: Uint8Array;
  readonly flags: Uint16Array;
}

export interface ProjectileBuffer extends MovingEntityBuffer {
  readonly hostile: Uint8Array;
  readonly passive: Uint8Array;
}

export interface TelegraphBuffer extends EntityBuffer {
  readonly strikes: Uint8Array;
  readonly shapeIndex: Uint8Array;
  readonly extentA: Float32Array;
  readonly extentB: Float32Array;
  readonly progress: Float32Array;
}

export interface FieldBuffer extends EntityBuffer {
  readonly radius: Float32Array;
  readonly remainingRatio: Float32Array;
  readonly hostile: Uint8Array;
  readonly skillCode: Uint8Array;
}

export interface PickupBuffer {
  count: number;
  readonly capacity: number;
  readonly uid: Uint32Array;
  readonly pickupKindIndex: Uint8Array;
  readonly rarityIndex: Uint8Array;
  readonly x: Float32Array;
  readonly z: Float32Array;
}

export interface HeroSnapshot {
  x: number;
  z: number;
  previousX: number;
  previousZ: number;
  facingRadians: number;
  hp: number;
  maxHp: number;
  shield: number;
  level: number;
  xp: number;
  dashCooldownSeconds: number;
  dashing: boolean;
  invulnerable: boolean;
  readonly skillCooldownSeconds: Float32Array;
  readonly skillPhaseIndex: Int8Array;
  readonly buffCooldownSeconds: Float32Array;
  readonly buffRemainingSeconds: Float32Array;
}

export interface WorldSnapshot {
  tick: number;
  wave: number;
  elapsedSeconds: number;
  remainingHpRatio: number;
  subWaveIndex: number;
  subWaveCount: number;
  enemiesRemaining: number;
  hostileKinds: readonly HostileKindId[];
  effectKinds: readonly EffectKindId[];
  readonly hero: HeroSnapshot;
  readonly enemies: EnemyBuffer;
  readonly projectiles: ProjectileBuffer;
  readonly telegraphs: TelegraphBuffer;
  readonly fields: FieldBuffer;
  readonly pickups: PickupBuffer;
}

export interface RenderSnapshot {
  readonly world: Readonly<WorldSnapshot>;
  readonly interpolation: number;
}

function createEntityBuffer(capacity: number): EntityBuffer {
  return {
    count: 0,
    capacity,
    uid: new Uint32Array(capacity),
    kindIndex: new Uint16Array(capacity),
    elementIndex: new Uint8Array(capacity),
    x: new Float32Array(capacity),
    z: new Float32Array(capacity),
    facingRadians: new Float32Array(capacity),
  };
}

function createMovingEntityBuffer(capacity: number): MovingEntityBuffer {
  return {
    ...createEntityBuffer(capacity),
    previousX: new Float32Array(capacity),
    previousZ: new Float32Array(capacity),
    radius: new Float32Array(capacity),
  };
}

function createEnemyBuffer(): EnemyBuffer {
  return {
    ...createMovingEntityBuffer(MAX_ACTIVE_ENEMIES),
    hpRatio: new Float32Array(MAX_ACTIVE_ENEMIES),
    affixMask: new Uint8Array(MAX_ACTIVE_ENEMIES),
    flags: new Uint16Array(MAX_ACTIVE_ENEMIES),
  };
}

function createProjectileBuffer(): ProjectileBuffer {
  return {
    ...createMovingEntityBuffer(MAX_ACTIVE_PROJECTILES),
    hostile: new Uint8Array(MAX_ACTIVE_PROJECTILES),
    passive: new Uint8Array(MAX_ACTIVE_PROJECTILES),
  };
}

function createTelegraphBuffer(): TelegraphBuffer {
  return {
    ...createEntityBuffer(MAX_ACTIVE_TELEGRAPHS),
    strikes: new Uint8Array(MAX_ACTIVE_TELEGRAPHS),
    shapeIndex: new Uint8Array(MAX_ACTIVE_TELEGRAPHS),
    extentA: new Float32Array(MAX_ACTIVE_TELEGRAPHS),
    extentB: new Float32Array(MAX_ACTIVE_TELEGRAPHS),
    progress: new Float32Array(MAX_ACTIVE_TELEGRAPHS),
  };
}

function createFieldBuffer(): FieldBuffer {
  return {
    ...createEntityBuffer(MAX_ACTIVE_FIELDS),
    radius: new Float32Array(MAX_ACTIVE_FIELDS),
    remainingRatio: new Float32Array(MAX_ACTIVE_FIELDS),
    hostile: new Uint8Array(MAX_ACTIVE_FIELDS),
    skillCode: new Uint8Array(MAX_ACTIVE_FIELDS),
  };
}

function createPickupBuffer(): PickupBuffer {
  return {
    count: 0,
    capacity: MAX_ACTIVE_PICKUPS,
    uid: new Uint32Array(MAX_ACTIVE_PICKUPS),
    pickupKindIndex: new Uint8Array(MAX_ACTIVE_PICKUPS),
    rarityIndex: new Uint8Array(MAX_ACTIVE_PICKUPS),
    x: new Float32Array(MAX_ACTIVE_PICKUPS),
    z: new Float32Array(MAX_ACTIVE_PICKUPS),
  };
}

function createHeroSnapshot(): HeroSnapshot {
  return {
    x: 0,
    z: 0,
    previousX: 0,
    previousZ: 0,
    facingRadians: 0,
    hp: 0,
    maxHp: 0,
    shield: 0,
    level: 1,
    xp: 0,
    dashCooldownSeconds: 0,
    dashing: false,
    invulnerable: false,
    skillCooldownSeconds: new Float32Array(MAX_ACTIVE_SKILL_SLOTS),
    skillPhaseIndex: new Int8Array(MAX_ACTIVE_SKILL_SLOTS).fill(-1),
    buffCooldownSeconds: new Float32Array(MAX_BUFF_SKILL_SLOTS),
    buffRemainingSeconds: new Float32Array(MAX_BUFF_SKILL_SLOTS),
  };
}

export function createWorldSnapshot(): WorldSnapshot {
  return {
    tick: 0,
    wave: 1,
    elapsedSeconds: 0,
    remainingHpRatio: 1,
    subWaveIndex: 0,
    subWaveCount: 1,
    enemiesRemaining: 0,
    hostileKinds: [],
    effectKinds: [],
    hero: createHeroSnapshot(),
    enemies: createEnemyBuffer(),
    projectiles: createProjectileBuffer(),
    telegraphs: createTelegraphBuffer(),
    fields: createFieldBuffer(),
    pickups: createPickupBuffer(),
  };
}
