import type { DamagePacket } from "../contracts/combat.ts";
import type { ElementId } from "../contracts/elements.ts";
import type { HostileKindId } from "../contracts/enemies.ts";
import type { HeroComputedStats } from "../contracts/hero.ts";
import type { EliteAffixRange } from "../contracts/powerCurve.ts";
import type { SimCombatModifiers, WaveSpec } from "../contracts/sim.ts";
import type { SkillTag } from "../contracts/skills.ts";
import type { WorldSnapshot } from "../contracts/snapshot.ts";
import type {
  DamageModifiers,
  DamageOutcome,
  DamageTarget,
} from "../rules/damage.ts";
import type { FalloffScratch } from "../rules/falloff.ts";
import type { SpawnPlan } from "./spawner.ts";
import type {
  BuffModifiers,
  HitSource,
  HostileDefinition,
  SimContext,
  SkillDefinition,
} from "./definitions.ts";
import type { LegendaryHooks } from "./legendary/hooks.ts";
import type { SimLoadout } from "./loadout.ts";
import type { FieldPool, TelegraphPool } from "./pools/areaPools.ts";
import type { PickupPool } from "./pools/pickupPool.ts";
import type { SimContent } from "./registries.ts";
import type { SkillBar } from "./skillSlot.ts";
import type { SpatialGrid } from "./spatialGrid.ts";

export type Writable<T> = { -readonly [Key in keyof T]: T[Key] };

export type SimStatus = "running" | "cleared" | "defeated";

export interface HeroMotion {
  dashSeconds: number;
  dashX: number;
  dashZ: number;
  dashCooldownSeconds: number;
  invulnerableSeconds: number;
  hitGraceSeconds: number;
}

export interface DamageScratch {
  readonly packet: Writable<DamagePacket>;
  readonly modifiers: Writable<DamageModifiers>;
  readonly target: Writable<DamageTarget>;
  readonly outcome: DamageOutcome;
}

export interface SimRuntime extends SimContext {
  stats: HeroComputedStats;
  modifiers: SimCombatModifiers;
  heroElement: ElementId;
  skillBar: SkillBar;
  status: SimStatus;
  remainingHp: number;
  pendingHeal: number;
  activeCast: number;
  readonly legendary: LegendaryHooks;
  readonly loadout: SimLoadout;
  readonly content: SimContent;
  readonly snapshot: WorldSnapshot;
  readonly fields: FieldPool;
  readonly telegraphs: TelegraphPool;
  readonly pickups: PickupPool;
  readonly grid: SpatialGrid;
  readonly falloff: FalloffScratch;
  readonly damageScratch: DamageScratch;
  readonly strikeSlots: Uint16Array;
  readonly neighbors: Uint16Array;
  readonly projectileHits: Uint16Array;
  readonly candidateIds: Uint32Array;
  readonly candidateDistances: Float64Array;
  readonly heroMotion: HeroMotion;
  readonly buffModifiers: BuffModifiers;
  readonly skillDefinitions: readonly SkillDefinition[];
  readonly hostiles: readonly HostileDefinition[];
  readonly hostileKinds: readonly HostileKindId[];
  readonly spawnPlan: SpawnPlan;
  readonly eliteWave: boolean;
  readonly affixRange: EliteAffixRange;
  readonly speedScale: number;
  readonly enemyDamage: number;
  readonly waveSpec: WaveSpec;
  attackSpeed(): number;
  skillIndexOf(skillId: string): number;
  hostileEffectIndex(kindIndex: number): number;
  storedSource(
    skillIndex: number,
    damage: number,
    elementIndex: number,
    tags: readonly SkillTag[],
  ): Writable<HitSource>;
  takeGoldShare(): number;
  takeXpShare(xpReward: number): number;
  enemyElement(slot: number): ElementId;
}
