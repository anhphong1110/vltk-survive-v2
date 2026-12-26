import { expect, test } from "vitest";
import {
  ELITE_AFFIXES,
  MAX_ACTIVE_ENEMIES,
  seedRngState,
  type HeroState,
  type SimSetup,
  type WaveSpec,
} from "../../src/contracts/index.ts";
import {
  createFixtureContent,
  createFixtureSetup,
  createIdleInput,
  createSim,
  fixtureAutopilot,
  FIXTURE_HERO,
  type ActiveSkillDefinition,
  type EnemyDefinition,
  type SimContent,
} from "../../src/sim/index.ts";

const WARMUP_TICKS = 600;
const MEASURED_TICKS = 900;
const STEP_BUDGET_MS = 4;

const volley: ActiveSkillDefinition = {
  kind: "active",
  id: "hoaTienLienChau",
  element: "hoa",
  tags: ["projectile", "pierce"],
  cooldownSeconds: 0.1,
  aoeRadius: null,
  baseDamage: 20,
  damagePerLevel: 0,
  phases: { windup: 0.02, active: 0.02, recovery: 0.02 },
  range: 900,
  onActivate(ctx, cast) {
    const request = ctx.projectileRequest;
    request.x = ctx.hero.x;
    request.z = ctx.hero.z;
    request.speed = 420;
    request.radius = 8;
    request.lifeSeconds = 1.6;
    request.damage = cast.damage;
    request.splashRadius = 0;
    request.pierce = 4;
    for (let shot = 0; shot < 16; shot += 1) {
      request.directionRadians = cast.facingRadians + (shot * Math.PI) / 8;
      ctx.spawnProjectile(cast);
    }
  },
};

const zone: ActiveSkillDefinition = {
  kind: "active",
  id: "tranPhu",
  element: "tho",
  tags: ["zone", "aoe"],
  cooldownSeconds: 0.1,
  aoeRadius: 120,
  baseDamage: 6,
  damagePerLevel: 0,
  phases: { windup: 0.02, active: 0.02, recovery: 0.02 },
  range: 900,
  onActivate(ctx, cast) {
    const request = ctx.fieldRequest;
    request.x = cast.targetX;
    request.z = cast.targetZ;
    request.radius = 120;
    request.durationSeconds = 4;
    request.tickSeconds = 0.25;
    request.damage = cast.damage;
    request.followHero = false;
    ctx.spawnField(cast);
  },
};

const shooter: EnemyDefinition = {
  id: "enemy:perfShooter",
  archetype: "ranged",
  element: "kim",
  radius: 15,
  moveSpeed: 80,
  armor: 2,
  xpReward: 3,
  firstWave: 1,
  lastWave: 30,
  spawnWeight: 2,
  hpWeight: 1,
  behavior: {
    update(ctx, slot) {
      const { enemies, hero } = ctx;
      const { x, z } = enemies.buffer;
      ctx.moveEnemyToward(slot, hero.x, hero.z);
      if (enemies.attackCooldown[slot]! > 0) return;
      enemies.attackCooldown[slot] = 1;
      const request = ctx.projectileRequest;
      request.x = x[slot]!;
      request.z = z[slot]!;
      request.directionRadians = Math.atan2(
        hero.z - z[slot]!,
        hero.x - x[slot]!,
      );
      request.speed = 260;
      request.radius = 6;
      request.lifeSeconds = 2;
      request.damage = enemies.damage[slot]!;
      request.splashRadius = 0;
      request.pierce = 0;
      ctx.spawnHostileProjectile(slot);
    },
  },
};

function stressContent(): SimContent {
  const content = createFixtureContent();
  content.skills.register(volley).register(zone);
  content.enemies.register(shooter);
  return content;
}

function stressSetup(waveOverride: Partial<WaveSpec>): SimSetup {
  const base = createFixtureSetup(1, seedRngState(1, "combat"));
  const hero: HeroState = {
    ...FIXTURE_HERO,
    hp: 1e9,
    activeSkills: [
      ...FIXTURE_HERO.activeSkills,
      { skillId: "hoaTienLienChau", level: 1, variantId: null },
      { skillId: "tranPhu", level: 1, variantId: null },
    ],
  };
  return {
    ...base,
    hero,
    stats: { ...base.stats, maxHp: 1e9 },
    wave: {
      ...base.wave,
      enemyCount: 20_000,
      targetAlive: MAX_ACTIVE_ENEMIES,
      totalHp: 20_000 * 300,
      ...waveOverride,
    },
  };
}

const AFFIXED: Partial<WaveSpec> = {
  wave: 30,
  morphology: "elite",
  affixPool: ELITE_AFFIXES,
};

test.each([
  ["without affixes", {}],
  ["with elite affixes", AFFIXED],
])("averages under 4ms per step at the enemy cap %s", (_, waveOverride) => {
  const sim = createSim(stressSetup(waveOverride), stressContent());
  const input = createIdleInput();
  for (let tick = 0; tick < WARMUP_TICKS; tick += 1) {
    sim.step(fixtureAutopilot(input, tick));
  }
  const { enemies, projectiles, fields } = sim.snapshot;
  let elapsed = 0;
  let enemySum = 0;
  let projectileSum = 0;
  let fieldSum = 0;
  let kills = 0;
  let affixTriggers = 0;
  for (let tick = 0; tick < MEASURED_TICKS; tick += 1) {
    fixtureAutopilot(input, WARMUP_TICKS + tick);
    const start = performance.now();
    sim.step(input);
    elapsed += performance.now() - start;
    enemySum += enemies.count;
    projectileSum += projectiles.count;
    fieldSum += fields.count;
    sim.drainEvents((event) => {
      if (event.type === "enemyKilled") kills += 1;
      if (event.type === "affixTriggered") affixTriggers += 1;
    });
  }
  expect(sim.status).toBe("running");
  expect(affixTriggers > 0).toBe(waveOverride === AFFIXED);
  expect(enemySum / MEASURED_TICKS).toBeGreaterThan(MAX_ACTIVE_ENEMIES - 5);
  expect(projectileSum / MEASURED_TICKS).toBeGreaterThan(60);
  expect(fieldSum / MEASURED_TICKS).toBeGreaterThan(8);
  expect(kills).toBeGreaterThan(100);
  expect(elapsed / MEASURED_TICKS).toBeLessThan(STEP_BUDGET_MS);
});
