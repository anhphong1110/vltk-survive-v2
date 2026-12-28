import { FIXED_DT_SECONDS } from "../contracts/constants.ts";
import type { HeroBuildState, HeroComputedStats } from "../contracts/hero.ts";
import type { RngState } from "../contracts/rng.ts";
import type {
  CreateSim,
  Sim,
  SimCombatModifiers,
  SimInput,
  SimSetup,
} from "../contracts/sim.ts";
import type { SimEvent } from "../contracts/simEvents.ts";
import { SECT_SPECS } from "../contracts/skills.ts";
import type { RenderSnapshot } from "../contracts/snapshot.ts";
import { RuntimeContext } from "./context.ts";
import type { SimContent } from "./registries.ts";
import { healHero } from "./combat/heroDamage.ts";
import type { SimStatus } from "./state.ts";
import {
  updateFields,
  updateTelegraphs,
} from "./systems/areaSystem.ts";
import {
  advanceBossPhases,
  rebuildEnemyGrid,
  removeDeadEnemies,
  updateEnemies,
} from "./systems/enemySystem.ts";
import { updateHeroMovement } from "./systems/heroSystem.ts";
import { updatePickups, vacuumPickups } from "./systems/pickupSystem.ts";
import { updateProjectiles } from "./systems/projectileSystem.ts";
import {
  buildSkillBar,
  updateActiveSkills,
  updateBuffs,
  writeSkillSnapshot,
} from "./systems/skillSystem.ts";
import { updateSkillStatuses } from "./systems/skillStatusSystem.ts";
import { updateSpawns } from "./systems/spawnSystem.ts";

const MAX_STEP_SECONDS = 0.25;
const ACCUMULATOR_EPSILON = 1e-9;

export interface WorldSim extends Sim {
  readonly status: SimStatus;
  readonly renderSnapshot: RenderSnapshot;
  step(input: Readonly<SimInput>, dt?: number): void;
  drainEvents(visit: (event: SimEvent) => void): number;
  forceClearWave(): void;
}

class World implements WorldSim {
  private readonly runtime: RuntimeContext;
  private readonly frame: {
    readonly world: RuntimeContext["snapshot"];
    interpolation: number;
  };
  private accumulator = 0;

  constructor(setup: SimSetup, content: SimContent) {
    this.runtime = new RuntimeContext(setup, content);
    this.frame = { world: this.runtime.snapshot, interpolation: 0 };
    writeSkillSnapshot(this.runtime);
  }

  get snapshot(): RuntimeContext["snapshot"] {
    return this.runtime.snapshot;
  }

  get renderSnapshot(): RenderSnapshot {
    return this.frame;
  }

  get events(): RuntimeContext["events"] {
    return this.runtime.events;
  }

  get status(): SimStatus {
    return this.runtime.status;
  }

  step(input: Readonly<SimInput>, dt: number = FIXED_DT_SECONDS): void {
    if (!(dt >= 0)) throw new RangeError(`Step duration must be >= 0: ${dt}`);
    this.runtime.events.clear();
    this.accumulator += Math.min(dt, MAX_STEP_SECONDS);
    while (this.accumulator + ACCUMULATOR_EPSILON >= FIXED_DT_SECONDS) {
      this.accumulator = Math.max(0, this.accumulator - FIXED_DT_SECONDS);
      this.tick(input);
    }
    this.frame.interpolation = this.accumulator / FIXED_DT_SECONDS;
  }

  updateHero(
    hero: HeroBuildState,
    stats: HeroComputedStats,
    modifiers?: SimCombatModifiers,
  ): void {
    const rt = this.runtime;
    const bar = buildSkillBar(
      rt.content.skills,
      hero,
      rt.loadout.tagParams,
      rt.skillBar,
    );
    for (const buff of rt.skillBar.buffs) {
      if (bar.buffs.includes(buff) || buff.remainingSeconds <= 0) continue;
      rt.events.emit("buffEnded").skillId = buff.definition.id;
      buff.definition.onEnd?.(rt, buff);
    }
    const gainedMaxHp = Math.max(0, stats.maxHp - rt.stats.maxHp);
    rt.skillBar = bar;
    rt.legendary.onSkillBarChanged();
    rt.stats = stats;
    rt.modifiers = modifiers ?? rt.modifiers;
    rt.heroElement = SECT_SPECS[hero.sectId].element;
    const target = rt.snapshot.hero;
    target.level = hero.level;
    target.maxHp = stats.maxHp;
    if (target.hp > 0) {
      target.hp = Math.min(stats.maxHp, target.hp + gainedMaxHp);
    }
    target.shield = Math.min(target.shield, stats.maxHp);
    writeSkillSnapshot(rt);
  }

  combatRng(): RngState {
    return this.runtime.rng.snapshot();
  }

  drainEvents(visit: (event: SimEvent) => void): number {
    const { events } = this.runtime;
    const count = events.length;
    for (let index = 0; index < count; index += 1) visit(events.at(index));
    events.clear();
    return count;
  }

  forceClearWave(): void {
    const { spawnPlan, snapshot } = this.runtime;
    spawnPlan.spawned = spawnPlan.kinds.length;
    snapshot.enemies.count = 0;
    snapshot.enemiesRemaining = 0;
  }

  private tick(input: Readonly<SimInput>): void {
    const rt = this.runtime;
    if (rt.status !== "running") return;
    this.rememberPositions();
    updateHeroMovement(rt, input);
    updateSpawns(rt);
    updateEnemies(rt);
    rebuildEnemyGrid(rt);
    rt.legendary.update();
    updateBuffs(rt, input);
    updateActiveSkills(rt, input);
    updateProjectiles(rt);
    updateFields(rt);
    advanceBossPhases(rt);
    rt.legendary.watchTelegraphs();
    updateTelegraphs(rt);
    rt.legendary.flush();
    updateSkillStatuses(rt);
    removeDeadEnemies(rt);
    updatePickups(rt);
    this.applyLifeSteal();
    this.advanceClock();
    this.concludeWave();
    writeSkillSnapshot(rt);
  }

  private rememberPositions(): void {
    const { hero, enemies, projectiles } = this.runtime.snapshot;
    hero.previousX = hero.x;
    hero.previousZ = hero.z;
    enemies.previousX.set(enemies.x);
    enemies.previousZ.set(enemies.z);
    projectiles.previousX.set(projectiles.x);
    projectiles.previousZ.set(projectiles.z);
  }

  private applyLifeSteal(): void {
    const rt = this.runtime;
    if (rt.pendingHeal <= 0) return;
    const missing = rt.snapshot.hero.maxHp - rt.snapshot.hero.hp;
    healHero(rt, rt.pendingHeal);
    rt.legendary.settleLifeSteal(rt.pendingHeal, missing);
    rt.pendingHeal = 0;
  }

  private advanceClock(): void {
    const { snapshot, remainingHp, waveSpec, spawnPlan } = this.runtime;
    snapshot.enemiesRemaining =
      spawnPlan.kinds.length - spawnPlan.spawned + snapshot.enemies.count;
    snapshot.tick += 1;
    snapshot.elapsedSeconds = snapshot.tick * FIXED_DT_SECONDS;
    snapshot.remainingHpRatio = Math.max(0, remainingHp / waveSpec.totalHp);
  }

  private concludeWave(): void {
    const rt = this.runtime;
    const { spawnPlan, enemies, snapshot } = rt;
    const spawnedAll = spawnPlan.spawned >= spawnPlan.kinds.length;
    if (rt.status !== "running" || !spawnedAll || enemies.count > 0) return;
    rt.status = "cleared";
    vacuumPickups(rt);
    snapshot.projectiles.count = 0;
    snapshot.fields.count = 0;
    snapshot.telegraphs.count = 0;
    snapshot.remainingHpRatio = 0;
    rt.events.emit("waveCleared").clearSeconds = snapshot.elapsedSeconds;
  }
}

export function createSim(setup: SimSetup, content: SimContent): WorldSim {
  return new World(setup, content);
}

export function createSimFactory(content: SimContent): CreateSim {
  return (setup) => createSim(setup, content);
}
