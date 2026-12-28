import {
  FIXED_DT_SECONDS,
  MAX_ACTIVE_ENEMIES,
} from "../contracts/constants.ts";
import { ELEMENTS, type ElementId } from "../contracts/elements.ts";
import type { HostileKindId } from "../contracts/enemies.ts";
import { LEGENDARY_EFFECTS } from "../contracts/gear.ts";
import type { HeroComputedStats } from "../contracts/hero.ts";
import {
  eliteAffixRange,
  enemyBaseDamage,
  speedScale,
  type EliteAffixRange,
} from "../contracts/powerCurve.ts";
import { createRng, type Rng } from "../contracts/rng.ts";
import type {
  SimCombatModifiers,
  SimSetup,
  WaveSpec,
} from "../contracts/sim.ts";
import { SECT_SPECS, type SkillTag } from "../contracts/skills.ts";
import {
  createWorldSnapshot,
  type EffectKindId,
  type WorldSnapshot,
} from "../contracts/snapshot.ts";
import { MORPHOLOGY_SPECS } from "../contracts/waves.ts";
import { elementMultipliers } from "../rules/elements.ts";
import { createFalloffScratch } from "../rules/falloff.ts";
import { enemyDamageSource } from "./combat/damageSource.ts";
import {
  damageHeroFrom,
  healHero,
  payHealthShare,
} from "./combat/heroDamage.ts";
import * as spawns from "./combat/spawns.ts";
import * as strikes from "./combat/strikes.ts";
import type {
  BuffModifiers,
  FieldRequest,
  HitSource,
  HostileDefinition,
  ProjectileRequest,
  SkillDefinition,
  TelegraphRequest,
} from "./definitions.ts";
import { LegendaryEffects } from "./legendaryEffects.ts";
import { FieldPool, TelegraphPool } from "./pools/areaPools.ts";
import { EnemyPool } from "./pools/enemyPool.ts";
import { EventQueue } from "./pools/eventQueue.ts";
import { PickupPool } from "./pools/pickupPool.ts";
import { ProjectilePool } from "./pools/projectilePool.ts";
import type { SimContent } from "./registries.ts";
import type { SkillBar } from "./skillSlot.ts";
import { SpatialGrid } from "./spatialGrid.ts";
import {
  createSpawnPlan,
  createXpLedger,
  takeXp,
  type SpawnPlan,
  type XpLedger,
} from "./spawner.ts";
import type { SimRuntime, SimStatus, Writable } from "./state.ts";
import { createHeroMotion } from "./systems/heroSystem.ts";
import { buildSkillBar } from "./systems/skillSystem.ts";
import { resolveLoadout, type SimLoadout } from "./loadout.ts";

const MIN_ADD_HP_SHARE = 40;
const HAZARD_KINDS = ["hazard:stake", "hazard:fire", "hazard:ice"] as const;

export class RuntimeContext implements SimRuntime {
  readonly dt = FIXED_DT_SECONDS;
  readonly wave: number;
  readonly legendaryEffectIds: SimSetup["legendaryEffectIds"];
  readonly setBonusIds: SimSetup["setBonusIds"];
  readonly manualIds: SimSetup["manualIds"];
  readonly relicId: SimSetup["relicId"];
  readonly rng: Rng;
  readonly events = new EventQueue();
  readonly snapshot: WorldSnapshot = createWorldSnapshot();
  readonly enemies = new EnemyPool(this.snapshot.enemies);
  readonly projectiles = new ProjectilePool(this.snapshot.projectiles);
  readonly fields = new FieldPool(this.snapshot.fields);
  readonly telegraphs = new TelegraphPool(this.snapshot.telegraphs);
  readonly pickups = new PickupPool(this.snapshot.pickups);
  readonly grid = new SpatialGrid(MAX_ACTIVE_ENEMIES);
  readonly falloff = createFalloffScratch();
  readonly damageScratch = strikes.createDamageScratch();
  readonly strikeSlots = new Uint16Array(MAX_ACTIVE_ENEMIES);
  readonly slotScratch = new Uint16Array(MAX_ACTIVE_ENEMIES);
  readonly neighbors = new Uint16Array(MAX_ACTIVE_ENEMIES);
  readonly projectileHits = new Uint16Array(MAX_ACTIVE_ENEMIES);
  readonly candidateIds = new Uint32Array(MAX_ACTIVE_ENEMIES);
  readonly candidateDistances = new Float64Array(MAX_ACTIVE_ENEMIES);
  private readonly visitStamps = new Uint16Array(MAX_ACTIVE_ENEMIES);
  private visitStamp = 0;
  readonly heroMotion = createHeroMotion();
  readonly buffModifiers: BuffModifiers = {
    damageMultiplier: 1,
    attackSpeedMultiplier: 1,
    moveSpeedMultiplier: 1,
    damageTakenMultiplier: 1,
  };
  readonly projectileRequest: ProjectileRequest = {
    x: 0,
    z: 0,
    directionRadians: 0,
    speed: 0,
    radius: 0,
    lifeSeconds: 0,
    damage: 0,
    splashRadius: 0,
    pierce: 0,
  };
  readonly fieldRequest: FieldRequest = {
    x: 0,
    z: 0,
    radius: 0,
    durationSeconds: 0,
    tickSeconds: 0,
    damage: 0,
    followHero: false,
  };
  readonly telegraphRequest: TelegraphRequest = {
    x: 0,
    z: 0,
    facingRadians: 0,
    shape: "circle",
    extentA: 0,
    extentB: 0,
    durationSeconds: 0,
    damage: 0,
    requiresSource: false,
  };
  readonly skillDefinitions: readonly SkillDefinition[];
  readonly hostiles: readonly HostileDefinition[];
  readonly hostileKinds: readonly HostileKindId[];
  readonly spawnPlan: SpawnPlan;
  readonly eliteWave: boolean;
  readonly affixRange: EliteAffixRange;
  readonly speedScale: number;
  readonly enemyDamage: number;
  readonly waveSpec: WaveSpec;
  readonly loadout: SimLoadout;
  private readonly skillIndices: ReadonlyMap<string, number>;
  private readonly source: Writable<HitSource>;
  private countedDrops = 0;
  private readonly xpLedger: XpLedger;
  stats: HeroComputedStats;
  modifiers: SimCombatModifiers;
  heroElement: ElementId;
  skillBar: SkillBar;
  status: SimStatus = "running";
  remainingHp: number;
  pendingHeal = 0;
  activeCast = 0;
  readonly legendary: LegendaryEffects;

  constructor(
    setup: SimSetup,
    readonly content: SimContent,
  ) {
    this.waveSpec = setup.wave;
    this.wave = setup.wave.wave;
    this.legendaryEffectIds = setup.legendaryEffectIds;
    this.setBonusIds = setup.setBonusIds;
    this.manualIds = setup.manualIds;
    this.relicId = setup.relicId;
    this.loadout = resolveLoadout(setup);
    this.stats = setup.stats;
    this.modifiers = setup;
    this.heroElement = SECT_SPECS[setup.hero.sectId].element;
    this.rng = createRng(setup.combatRng);
    this.skillDefinitions = content.skills.all();
    this.skillIndices = new Map(
      this.skillDefinitions.map((definition, index) => [definition.id, index]),
    );
    this.hostiles = [...content.enemies.all(), ...content.bosses.all()];
    this.hostileKinds = this.hostiles.map((definition) => definition.id);
    this.skillBar = buildSkillBar(
      content.skills,
      setup.hero,
      this.loadout.tagParams,
    );
    const { morphology } = setup.wave;
    this.eliteWave = morphology === "elite";
    this.affixRange = eliteAffixRange(this.wave);
    this.speedScale = speedScale(this.wave);
    this.enemyDamage =
      enemyBaseDamage(this.wave) *
      (morphology === "boss"
        ? 1
        : MORPHOLOGY_SPECS[morphology].damageMultiplier) *
      (setup.wave.damageScale ?? 1);
    this.remainingHp = setup.wave.totalHp;
    this.source = {
      skillId: "lienLoi",
      element: "kim",
      tags: [],
      damage: 0,
      aoeRadius: null,
    };
    this.spawnPlan = createSpawnPlan(setup.wave, this.hostiles, this.rng);
    this.xpLedger = createXpLedger(morphology);
    this.initializeSnapshot(setup);
    this.legendary = new LegendaryEffects(this);
  }

  private initializeSnapshot(setup: SimSetup): void {
    const { snapshot } = this;
    const { hero } = snapshot;
    if (!(setup.hero.hp > 0)) {
      throw new RangeError(`Hero HP must be positive: ${setup.hero.hp}`);
    }
    snapshot.wave = this.wave;
    snapshot.subWaveCount = this.spawnPlan.subWaves.length;
    snapshot.enemiesRemaining = this.spawnPlan.kinds.length;
    snapshot.hostileKinds = this.hostileKinds;
    const effectKinds: EffectKindId[] = [
      ...this.skillDefinitions.map((definition) => definition.id),
      ...this.hostileKinds,
      ...LEGENDARY_EFFECTS,
      ...HAZARD_KINDS,
    ];
    snapshot.effectKinds = effectKinds;
    hero.maxHp = setup.stats.maxHp;
    hero.hp = Math.min(setup.hero.hp, setup.stats.maxHp);
    hero.level = setup.hero.level;
    hero.xp = setup.hero.xp;
  }

  get hero(): WorldSnapshot["hero"] {
    return this.snapshot.hero;
  }

  attackSpeed(): number {
    return (
      this.stats.attackSpeedMultiplier *
      this.buffModifiers.attackSpeedMultiplier *
      this.legendary.attackSpeedMultiplier
    );
  }

  get bloodShield(): number {
    return this.legendary.bloodShield;
  }

  noteImpact(x: number, z: number, source: HitSource): void {
    this.legendary.noteImpact(x, z, source);
  }

  skillIndexOf(skillId: string): number {
    return this.skillIndices.get(skillId)!;
  }

  hostileEffectIndex(kindIndex: number): number {
    return this.skillDefinitions.length + kindIndex;
  }

  storedSource(
    skillIndex: number,
    damage: number,
    elementIndex: number,
    tags: readonly SkillTag[],
  ): Writable<HitSource> {
    const definition = this.skillDefinitions[skillIndex]!;
    this.source.skillId = definition.id;
    this.source.element = ELEMENTS[elementIndex]!;
    this.source.tags = tags;
    this.source.aoeRadius = definition.aoeRadius;
    this.source.damage = damage;
    return this.source;
  }

  takeGoldShare(): number {
    const { goldBudget, enemyCount } = this.waveSpec;
    const index = this.countedDrops;
    if (index >= enemyCount) return 0;
    this.countedDrops += 1;
    return (
      Math.floor((goldBudget * (index + 1)) / enemyCount) -
      Math.floor((goldBudget * index) / enemyCount)
    );
  }

  takeXpShare(xpReward: number): number {
    return takeXp(this.xpLedger, xpReward);
  }

  enemyElement(slot: number): ElementId {
    return ELEMENTS[this.enemies.buffer.elementIndex[slot]!]!;
  }

  beginVisit(): void {
    if (this.visitStamp === 0xffff) {
      this.visitStamps.fill(0);
      this.visitStamp = 0;
    }
    this.visitStamp += 1;
  }

  visit(slot: number): void {
    this.visitStamps[slot] = this.visitStamp;
  }

  visited(slot: number): boolean {
    return this.visitStamps[slot] === this.visitStamp;
  }

  queryCircle(x: number, z: number, radius: number, out: Uint16Array): number {
    const found = this.grid.queryCircle(x, z, radius, out);
    let living = 0;
    for (let index = 0; index < found; index += 1) {
      const slot = out[index]!;
      if (this.enemies.hp[slot]! <= 0) continue;
      out[living] = slot;
      living += 1;
    }
    return living;
  }

  nearestEnemy(x: number, z: number, range: number): number {
    const { buffer, hp } = this.enemies;
    let best = -1;
    let bestDistance = Infinity;
    for (let slot = 0; slot < this.enemies.count; slot += 1) {
      if (hp[slot]! <= 0) continue;
      const distance = (buffer.x[slot]! - x) ** 2 + (buffer.z[slot]! - z) ** 2;
      const reach = range + buffer.radius[slot]!;
      if (distance > reach * reach) continue;
      const closer =
        distance < bestDistance ||
        (distance === bestDistance && buffer.uid[slot]! < buffer.uid[best]!);
      if (!closer) continue;
      best = slot;
      bestDistance = distance;
    }
    return best;
  }

  strikeCircle(x: number, z: number, radius: number, source: HitSource): number {
    return strikes.strikeCircle(this, x, z, radius, source);
  }

  strikeCone(
    x: number,
    z: number,
    radius: number,
    facingRadians: number,
    halfAngleRadians: number,
    source: HitSource,
  ): number {
    return strikes.strikeCone(
      this,
      x,
      z,
      radius,
      facingRadians,
      halfAngleRadians,
      source,
    );
  }

  strikeSequence(
    slots: Uint16Array,
    count: number,
    source: HitSource,
  ): number {
    return strikes.strikeSequence(this, slots, count, source);
  }

  spawnProjectile(source: HitSource): number {
    return spawns.addSkillProjectile(this, source);
  }

  spawnHostileProjectile(sourceSlot: number): number {
    return spawns.addHostileProjectile(this, sourceSlot);
  }

  spawnField(source: HitSource): number {
    return spawns.addSkillField(this, source);
  }

  spawnHostileField(sourceSlot: number): number {
    return spawns.addHostileField(this, sourceSlot);
  }

  spawnTelegraph(sourceSlot: number): number {
    return spawns.addTelegraph(this, sourceSlot);
  }

  spawnEnemy(kindId: HostileKindId, x: number, z: number): number {
    const kindIndex = this.kindIndexOf(kindId);
    const definition = this.hostiles[kindIndex]!;
    const { totalHp, enemyCount } = this.waveSpec;
    const weight = "hpWeight" in definition ? definition.hpWeight : 1;
    const hp = (totalHp / Math.max(enemyCount, MIN_ADD_HP_SHARE)) * weight;
    return spawns.placeEnemy(this, kindIndex, x, z, hp, false);
  }

  spawnSummon(
    kindId: HostileKindId,
    x: number,
    z: number,
    hp: number,
    summonerSlot: number,
  ): number {
    const kindIndex = this.kindIndexOf(kindId);
    const slot = spawns.placeEnemy(this, kindIndex, x, z, hp, false);
    if (slot < 0) return slot;
    this.enemies.xpReward[slot] = 0;
    this.enemies.summonerUid[slot] = this.enemies.buffer.uid[summonerSlot]!;
    return slot;
  }

  destroyEnemy(slot: number): void {
    strikes.destroyEnemy(this, slot);
  }

  cancelTelegraphs(sourceSlot: number, keepAffixes = false): void {
    const uid = this.enemies.buffer.uid[sourceSlot]!;
    spawns.removeTelegraphsFrom(this, uid, keepAffixes);
  }

  private kindIndexOf(kindId: HostileKindId): number {
    const kindIndex = this.hostileKinds.indexOf(kindId);
    if (kindIndex < 0) throw new Error(`Hostile is not registered: ${kindId}`);
    return kindIndex;
  }

  moveEnemyToward(slot: number, x: number, z: number): void {
    const { enemies } = this;
    const { buffer } = enemies;
    const dx = x - buffer.x[slot]!;
    const dz = z - buffer.z[slot]!;
    const distance = Math.sqrt(dx * dx + dz * dz);
    if (distance === 0) return;
    if (enemies.affixWindupSeconds[slot]! > 0) return;
    const slow = enemies.slowSeconds[slot]! > 0 ? enemies.slowFactor[slot]! : 1;
    const step = Math.min(distance, enemies.speed[slot]! * slow * this.dt);
    buffer.x[slot] = spawns.clampX(buffer.x[slot]! + (dx / distance) * step);
    buffer.z[slot] = spawns.clampZ(buffer.z[slot]! + (dz / distance) * step);
    buffer.facingRadians[slot] = Math.atan2(dz, dx);
  }

  private debuffSeconds(slot: number, seconds: number): number {
    return (
      seconds *
      elementMultipliers(
        this.heroElement,
        this.enemyElement(slot),
        this.modifiers.ringBonus,
      ).debuff
    );
  }

  slowEnemy(slot: number, factor: number, seconds: number): void {
    this.enemies.slowFactor[slot] = factor;
    this.enemies.slowSeconds[slot] = Math.max(
      this.enemies.slowSeconds[slot]!,
      this.debuffSeconds(slot, seconds),
    );
  }

  stunEnemy(slot: number, seconds: number): void {
    this.enemies.stunSeconds[slot] = Math.max(
      this.enemies.stunSeconds[slot]!,
      this.debuffSeconds(slot, seconds),
    );
  }

  damageHero(amount: number, sourceSlot: number): boolean {
    const { buffer } = this.enemies;
    return damageHeroFrom(
      this,
      amount,
      buffer.elementIndex[sourceSlot]!,
      buffer.uid[sourceSlot]!,
      buffer.kindIndex[sourceSlot]!,
      enemyDamageSource(this, sourceSlot),
    );
  }

  healHero(amount: number): void {
    healHero(this, amount);
  }

  payHealthShare(share: number): void {
    payHealthShare(this, share);
  }

  addShield(amount: number): void {
    const { hero } = this.snapshot;
    const scaled = amount > 0 ? amount * (1 + this.loadout.shieldPct) : amount;
    hero.shield = Math.min(hero.maxHp, hero.shield + scaled);
  }
}
