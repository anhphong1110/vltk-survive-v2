import type { TelegraphKind } from "../contracts/combat.ts";
import type { ElementId } from "../contracts/elements.ts";
import type {
  BossId,
  EnemyArchetype,
  EnemyId,
  HostileKindId,
} from "../contracts/enemies.ts";
import type {
  LegendaryEffectId,
  ManualId,
  RelicId,
  SetBonusId,
} from "../contracts/gear.ts";
import type { HeroComputedStats } from "../contracts/hero.ts";
import type { Rng } from "../contracts/rng.ts";
import type { SimCombatModifiers } from "../contracts/sim.ts";
import type {
  ActiveSkillId,
  BuffSkillId,
  SkillId,
  SkillPhaseDurations,
  SkillTag,
  SkillVariantId,
} from "../contracts/skills.ts";
import type { HeroSnapshot } from "../contracts/snapshot.ts";
import type { SkillParam } from "../data/schema.ts";
import type { EnemyPool } from "./pools/enemyPool.ts";
import type { EventQueue } from "./pools/eventQueue.ts";
import type { ProjectilePool } from "./pools/projectilePool.ts";

export interface HitSource {
  readonly skillId: SkillId;
  readonly element: ElementId;
  readonly tags: readonly SkillTag[];
  damage: number;
  aoeRadius: number | null;
  armorPen?: number;
  critBonus?: number;
  vsArmor?: ArmorBreaker | null;
  once?: StruckOnce | null;
  literal?: boolean;
}

export interface StruckOnce {
  readonly stamps: Uint32Array;
  stamp: number;
}

export interface ArmorBreaker {
  readonly minArmor: number;
  readonly damageMultiplier: number;
}

export type SkillParams = Record<SkillParam, number>;

export interface SkillCast extends HitSource {
  readonly params: Readonly<SkillParams>;
  readonly level: number;
  readonly variantId: SkillVariantId | null;
  readonly targetX: number;
  readonly targetZ: number;
  readonly facingRadians: number;
  readonly manualAim: boolean;
  readonly memory: Float64Array;
  readonly castId: number;
  readonly rangeScale: number;
  readonly radiusScale: number;
  impactX: number;
  impactZ: number;
}

export interface SkillFormInfo {
  readonly tags: readonly SkillTag[];
  readonly damageMultiplier: number;
  readonly delivery: {
    readonly kind: SkillTag;
    readonly radius?: number;
    readonly halfAngleRadians?: number;
  };
}

export interface BuffModifiers {
  damageMultiplier: number;
  attackSpeedMultiplier: number;
  moveSpeedMultiplier: number;
  damageTakenMultiplier: number;
  armorBonus: number;
  fireLifeSteal: number;
  readonly elementResist: Float64Array;
}

export interface ProjectileRequest {
  x: number;
  z: number;
  directionRadians: number;
  speed: number;
  radius: number;
  lifeSeconds: number;
  damage: number;
  splashRadius: number;
  pierce: number;
}

export interface FieldRequest {
  x: number;
  z: number;
  radius: number;
  durationSeconds: number;
  tickSeconds: number;
  damage: number;
  followHero: boolean;
}

export interface TelegraphRequest {
  x: number;
  z: number;
  facingRadians: number;
  shape: TelegraphKind;
  extentA: number;
  extentB: number;
  durationSeconds: number;
  damage: number;
  requiresSource: boolean;
}

export interface SimContext {
  readonly dt: number;
  readonly wave: number;
  readonly hero: Readonly<HeroSnapshot>;
  readonly stats: HeroComputedStats;
  readonly modifiers: SimCombatModifiers;
  readonly legendaryEffectIds: readonly LegendaryEffectId[];
  readonly setBonusIds: readonly SetBonusId[];
  readonly manualIds: readonly ManualId[];
  readonly relicId: RelicId | null;
  readonly enemies: EnemyPool;
  readonly projectiles: ProjectilePool;
  readonly rng: Rng;
  readonly events: EventQueue;
  readonly slotScratch: Uint16Array;
  readonly projectileRequest: ProjectileRequest;
  readonly fieldRequest: FieldRequest;
  readonly telegraphRequest: TelegraphRequest;
  beginVisit(): void;
  visit(slot: number): void;
  visited(slot: number): boolean;
  queryCircle(x: number, z: number, radius: number, out: Uint16Array): number;
  nearestEnemy(x: number, z: number, range: number): number;
  strikeCircle(x: number, z: number, radius: number, source: HitSource): number;
  strikeCone(
    x: number,
    z: number,
    radius: number,
    facingRadians: number,
    halfAngleRadians: number,
    source: HitSource,
  ): number;
  strikeSequence(slots: Uint16Array, count: number, source: HitSource): number;
  spawnProjectile(source: HitSource): number;
  spawnHostileProjectile(sourceSlot: number): number;
  spawnField(source: HitSource): number;
  spawnHostileField(sourceSlot: number): number;
  spawnTelegraph(sourceSlot: number): number;
  spawnEnemy(kindId: HostileKindId, x: number, z: number): number;
  spawnSummon(
    kindId: HostileKindId,
    x: number,
    z: number,
    hp: number,
    summonerSlot: number,
  ): number;
  destroyEnemy(slot: number): void;
  cancelTelegraphs(sourceSlot: number, keepAffixes?: boolean): void;
  moveEnemyToward(slot: number, x: number, z: number): void;
  slowEnemy(slot: number, factor: number, seconds: number): void;
  stunEnemy(slot: number, seconds: number): void;
  damageHero(amount: number, sourceSlot: number): boolean;
  healHero(amount: number): void;
  payHealthShare(share: number): void;
  addShield(amount: number): void;
  skillIndexOf(skillId: string): number;
  readonly bloodShield: number;
  lotusShield: number;
  noteImpact(x: number, z: number, source: HitSource): void;
}

export interface SkillDefinitionBase {
  readonly element: ElementId;
  readonly tags: readonly SkillTag[];
  readonly cooldownSeconds: number;
  readonly aoeRadius: number | null;
  readonly baseDamage: number;
  readonly damagePerLevel: number;
  onProjectileTick?(ctx: SimContext, projectileSlot: number): void;
}

export interface ActiveSkillDefinition extends SkillDefinitionBase {
  readonly kind: "active";
  readonly id: ActiveSkillId;
  readonly phases: SkillPhaseDurations;
  readonly range: number;
  onActivate(ctx: SimContext, cast: SkillCast): void;
  onActiveTick?(ctx: SimContext, cast: SkillCast): void;
  formFor?(cast: SkillCast): SkillFormInfo;
}

export interface BuffSkillDefinition extends SkillDefinitionBase {
  readonly kind: "buff";
  readonly id: BuffSkillId;
  readonly durationSeconds: number;
  readonly role?: "offense" | "defense";
  apply?(modifiers: BuffModifiers, cast: SkillCast): void;
  onStart?(ctx: SimContext, cast: SkillCast): void;
  onTick?(ctx: SimContext, cast: SkillCast): void;
  onHeroDamaged?(cast: SkillCast, amount: number): void;
  onEnd?(ctx: SimContext, cast: SkillCast): void;
}

export type SkillDefinition = ActiveSkillDefinition | BuffSkillDefinition;

export interface EnemyBehavior {
  onSpawn?(ctx: SimContext, slot: number): void;
  update(ctx: SimContext, slot: number): void;
  onStunned?(ctx: SimContext, slot: number): void;
  onTelegraphResolved?(
    ctx: SimContext,
    slot: number,
    x: number,
    z: number,
    facingRadians: number,
  ): void;
  onDeath?(ctx: SimContext, slot: number): void;
}

export interface HostileDefinitionBase {
  readonly element: ElementId;
  readonly radius: number;
  readonly moveSpeed: number;
  readonly armor: number;
  readonly xpReward: number;
  readonly behavior: EnemyBehavior;
}

export interface EnemyDefinition extends HostileDefinitionBase {
  readonly id: EnemyId;
  readonly archetype: EnemyArchetype;
  readonly firstWave: number;
  readonly lastWave: number;
  readonly spawnWeight: number;
  readonly hpWeight: number;
}

export interface BossDefinition extends HostileDefinitionBase {
  readonly id: BossId;
  readonly phaseThresholds: readonly number[];
  onPhaseChange?(
    ctx: SimContext,
    slot: number,
    phaseIndex: number,
    previousPhaseIndex: number,
  ): void;
}

export type HostileDefinition = EnemyDefinition | BossDefinition;
