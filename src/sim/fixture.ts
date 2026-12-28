import { HEAL_AFTER_WAVE, HERO_BASE_STATS } from "../contracts/hero.ts";
import type {
  HeroComputedStats,
  HeroState,
} from "../contracts/hero.ts";
import { createRng, seedRngState, type RngState } from "../contracts/rng.ts";
import type { SimInput, SimSetup } from "../contracts/sim.ts";
import { waveBudget } from "../rules/waveBudget.ts";
import type {
  ActiveSkillDefinition,
  EnemyDefinition,
  SimContext,
  SkillCast,
} from "./definitions.ts";
import { createSimContent, type SimContent } from "./registries.ts";
import { HERO_RADIUS_SU } from "./systems/heroSystem.ts";
import type { SimStatus } from "./state.ts";
import { createSim } from "./world.ts";

const CHAIN_TARGETS = 4;
const CHAIN_JUMP_RANGE_SU = 180;
const NOVA_RADIUS_SU = 110;
const CONTACT_COOLDOWN_SECONDS = 1;
const CASTER_RETREAT_DISTANCE_SU = 180;
const CASTER_APPROACH_DISTANCE_SU = 260;
const CASTER_CAST_RANGE_SU = 360;
const CASTER_COOLDOWN_SECONDS = 3.5;
const CASTER_TELEGRAPH_RADIUS_SU = 70;
const CASTER_TELEGRAPH_SECONDS = 0.9;
const AUTOPILOT_RADIANS_PER_TICK = 0.8 / 60;
const SMOKE_WAVES = [1, 2, 3] as const;
const SMOKE_MAX_TICKS = 180 * 60;

export const FIXTURE_STATS: HeroComputedStats = {
  ...HERO_BASE_STATS,
  maxHp: 400,
  damageMultiplier: 1.6,
  attackSpeedMultiplier: 1,
  critChance: 0.05,
  critMultiplier: 1.5,
  armorPen: 0,
  lifeSteal: 0.03,
  pickupRadius: 80,
};

export const FIXTURE_HERO: HeroState = {
  sectId: "huyenLoi",
  level: 1,
  xp: 0,
  hp: FIXTURE_STATS.maxHp,
  activeSkills: [
    { skillId: "lienLoi", level: 1, variantId: null },
    { skillId: "loiTrong", level: 1, variantId: null },
  ],
  buffSkills: [],
  unspentSkillPoints: 0,
};

function nearestUnvisited(
  ctx: SimContext,
  x: number,
  z: number,
  range: number,
): number {
  const { enemies } = ctx;
  let best = -1;
  let bestDistance = range * range;
  for (let slot = 0; slot < enemies.count; slot += 1) {
    if (!enemies.isAlive(slot) || ctx.visited(slot)) continue;
    const dx = enemies.buffer.x[slot]! - x;
    const dz = enemies.buffer.z[slot]! - z;
    const distance = dx * dx + dz * dz;
    if (distance > bestDistance) continue;
    best = slot;
    bestDistance = distance;
  }
  return best;
}

function castChain(ctx: SimContext, cast: SkillCast): void {
  const { slotScratch, enemies } = ctx;
  let { x, z } = ctx.hero;
  let range = chainSkill.range;
  let count = 0;
  ctx.beginVisit();
  while (count < CHAIN_TARGETS) {
    const slot = nearestUnvisited(ctx, x, z, range);
    if (slot < 0) break;
    ctx.visit(slot);
    slotScratch[count] = slot;
    count += 1;
    x = enemies.buffer.x[slot]!;
    z = enemies.buffer.z[slot]!;
    range = CHAIN_JUMP_RANGE_SU;
  }
  ctx.strikeSequence(slotScratch, count, cast);
}

const chainSkill: ActiveSkillDefinition = {
  kind: "active",
  id: "lienLoi",
  element: "tho",
  tags: ["chain"],
  cooldownSeconds: 0.9,
  aoeRadius: null,
  baseDamage: 22,
  damagePerLevel: 5,
  phases: { windup: 0.1, active: 0.05, recovery: 0.1 },
  range: 320,
  onActivate: castChain,
};

const novaSkill: ActiveSkillDefinition = {
  kind: "active",
  id: "loiTrong",
  element: "tho",
  tags: ["aoe"],
  cooldownSeconds: 2.5,
  aoeRadius: NOVA_RADIUS_SU,
  baseDamage: 18,
  damagePerLevel: 4,
  phases: { windup: 0.2, active: 0.05, recovery: 0.15 },
  range: NOVA_RADIUS_SU,
  onActivate(ctx, cast) {
    ctx.strikeCircle(ctx.hero.x, ctx.hero.z, NOVA_RADIUS_SU, cast);
  },
};

function distanceToHero(ctx: SimContext, slot: number): number {
  const { x, z } = ctx.enemies.buffer;
  const dx = ctx.hero.x - x[slot]!;
  const dz = ctx.hero.z - z[slot]!;
  return Math.sqrt(dx * dx + dz * dz);
}

const chaser: EnemyDefinition = {
  id: "enemy:fixtureChaser",
  archetype: "chaser",
  element: "tho",
  radius: 16,
  moveSpeed: 90,
  armor: 0,
  xpReward: 4,
  firstWave: 1,
  lastWave: 30,
  spawnWeight: 4,
  hpWeight: 1,
  behavior: {
    update(ctx, slot) {
      const { enemies, hero } = ctx;
      const reach = enemies.buffer.radius[slot]! + HERO_RADIUS_SU;
      if (distanceToHero(ctx, slot) > reach) {
        ctx.moveEnemyToward(slot, hero.x, hero.z);
        return;
      }
      if (enemies.attackCooldown[slot]! > 0) return;
      ctx.damageHero(enemies.damage[slot]!, slot);
      enemies.attackCooldown[slot] = CONTACT_COOLDOWN_SECONDS;
    },
  },
};

function keepCasterDistance(
  ctx: SimContext,
  slot: number,
  distance: number,
): void {
  const { hero } = ctx;
  const { x, z } = ctx.enemies.buffer;
  if (distance > CASTER_APPROACH_DISTANCE_SU) {
    ctx.moveEnemyToward(slot, hero.x, hero.z);
  } else if (distance < CASTER_RETREAT_DISTANCE_SU) {
    ctx.moveEnemyToward(slot, 2 * x[slot]! - hero.x, 2 * z[slot]! - hero.z);
  }
}

function castCircle(ctx: SimContext, slot: number): void {
  const request = ctx.telegraphRequest;
  request.x = ctx.hero.x;
  request.z = ctx.hero.z;
  request.facingRadians = 0;
  request.shape = "circle";
  request.extentA = CASTER_TELEGRAPH_RADIUS_SU;
  request.extentB = 0;
  request.durationSeconds = CASTER_TELEGRAPH_SECONDS;
  request.damage = ctx.enemies.damage[slot]!;
  ctx.spawnTelegraph(slot);
}

const caster: EnemyDefinition = {
  id: "enemy:fixtureCaster",
  archetype: "caster",
  element: "kim",
  radius: 15,
  moveSpeed: 70,
  armor: 0,
  xpReward: 6,
  firstWave: 1,
  lastWave: 30,
  spawnWeight: 1,
  hpWeight: 1.2,
  behavior: {
    onSpawn(ctx, slot) {
      ctx.enemies.attackCooldown[slot] = CASTER_COOLDOWN_SECONDS / 2;
    },
    update(ctx, slot) {
      const { enemies } = ctx;
      if (enemies.windupSeconds[slot]! > 0) return;
      const distance = distanceToHero(ctx, slot);
      keepCasterDistance(ctx, slot, distance);
      const ready = enemies.attackCooldown[slot]! <= 0;
      if (!ready || distance > CASTER_CAST_RANGE_SU) return;
      castCircle(ctx, slot);
      enemies.attackCooldown[slot] = CASTER_COOLDOWN_SECONDS;
    },
  },
};

export function createFixtureContent(): SimContent {
  const content = createSimContent();
  content.skills.register(chainSkill).register(novaSkill);
  content.enemies.register(chaser).register(caster);
  return content;
}

export function createFixtureSetup(
  wave: number,
  combatRng: RngState,
  hero: HeroState = FIXTURE_HERO,
): SimSetup {
  return {
    wave: waveBudget(wave, "standard"),
    hero,
    stats: FIXTURE_STATS,
    ringBonus: null,
    tagBonuses: [],
    weaponElement: null,
    legendaryEffectIds: [],
    setBonusIds: [],
    manualIds: [],
    relicId: null,
    combatRng,
  };
}

export function fixtureAutopilot(input: SimInput, tick: number): SimInput {
  const angle = tick * AUTOPILOT_RADIANS_PER_TICK;
  input.moveX = Math.cos(angle);
  input.moveZ = Math.sin(angle);
  input.aimX = 0;
  input.aimZ = 0;
  input.autoAim = true;
  input.dash = false;
  input.buffSlot0 = false;
  input.buffSlot1 = false;
  return input;
}

export function createIdleInput(): SimInput {
  return {
    moveX: 0,
    moveZ: 0,
    aimX: 0,
    aimZ: 0,
    autoAim: true,
    aimAssist: false,
    dash: false,
    buffSlot0: false,
    buffSlot1: false,
  };
}

export interface FixtureWaveResult {
  readonly wave: number;
  readonly status: SimStatus;
  readonly ticks: number;
  readonly hp: number;
  readonly level: number;
  readonly xp: number;
  readonly combatRng: RngState;
}

export function runFixtureSmoke(seed = 1): FixtureWaveResult[] {
  const content = createFixtureContent();
  const input = createIdleInput();
  const results: FixtureWaveResult[] = [];
  let combatRng = createRng(seedRngState(seed, "combat")).snapshot();
  let hero = FIXTURE_HERO;
  for (const wave of SMOKE_WAVES) {
    const sim = createSim(createFixtureSetup(wave, combatRng, hero), content);
    let ticks = 0;
    while (sim.status === "running" && ticks < SMOKE_MAX_TICKS) {
      sim.step(fixtureAutopilot(input, ticks));
      ticks += 1;
    }
    const { hp, maxHp, level, xp } = sim.snapshot.hero;
    combatRng = sim.combatRng();
    results.push({
      wave,
      status: sim.status,
      ticks,
      hp,
      level,
      xp,
      combatRng,
    });
    if (sim.status !== "cleared") break;
    const healed = Math.min(maxHp, hp + maxHp * HEAL_AFTER_WAVE);
    hero = { ...hero, hp: healed, level, xp };
  }
  return results;
}
