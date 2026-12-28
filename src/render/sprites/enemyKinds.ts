import type { HostileKindId } from "../../contracts/index.ts";
import { ZONE12_ENEMIES } from "../../data/enemies/zone12.ts";
import { ZONE34_ENEMIES } from "../../data/enemies/zone34.ts";

export const MOB_CHARACTERS = ["cuocPhi", "noTruc"] as const;

export const SWARM_SPRITE_SIZE = 1.4;
export const ELITE_SPRITE_SIZE = SWARM_SPRITE_SIZE * 1.12;
export const BOSS_SPRITE_SIZE = 2.8;
export const SPLIT_SCALE = 0.75;

const UNKNOWN_SPLIT_RADIUS_SU = 13;
const SPLIT_RADIUS_RATIO = 0.9;
const RANGED = 1;
const REACTIVE_BOSS: HostileKindId = "voDienTongSu";

const ENEMIES = [...ZONE12_ENEMIES, ...ZONE34_ENEMIES];

export class EnemyKindTable {
  private kinds: readonly HostileKindId[] = [];
  private character = new Uint8Array(0);
  private tintedKind = new Uint8Array(0);
  private reactiveKind = new Uint8Array(0);
  private baseRadius = new Float32Array(0);

  sync(kinds: readonly HostileKindId[]): void {
    if (kinds === this.kinds) return;
    this.kinds = kinds;
    this.character = new Uint8Array(kinds.length);
    this.tintedKind = new Uint8Array(kinds.length).fill(1);
    this.reactiveKind = new Uint8Array(kinds.length);
    this.baseRadius = new Float32Array(kinds.length);
    kinds.forEach((kind, index) => this.describe(kind, index));
  }

  characterOf(kind: number): number {
    return this.character[kind] ?? 0;
  }

  isTinted(kind: number): boolean {
    return this.tintedKind[kind] !== 0;
  }

  isReactiveBoss(kind: number): boolean {
    return this.reactiveKind[kind] === 1;
  }

  isSplitMinion(kind: number, radiusSu: number): boolean {
    const base = this.baseRadius[kind] ?? 0;
    return base > 0
      ? radiusSu < base * SPLIT_RADIUS_RATIO
      : radiusSu <= UNKNOWN_SPLIT_RADIUS_SU;
  }

  private describe(kind: HostileKindId, index: number): void {
    this.reactiveKind[index] = kind === REACTIVE_BOSS ? 1 : 0;
    const enemy = ENEMIES.find(({ id }) => id === kind);
    if (!enemy) return;
    this.baseRadius[index] = enemy.radius;
    const ranged =
      enemy.archetype === "ranged" || enemy.archetype === "caster";
    this.character[index] = ranged ? RANGED : 0;
    const drawn = MOB_CHARACTERS.some((name) => kind === `enemy:${name}`);
    this.tintedKind[index] = drawn ? 0 : 1;
  }
}
