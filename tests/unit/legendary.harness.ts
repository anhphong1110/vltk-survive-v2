import {
  ARENA_BOUNDS,
  seedRngState,
  type ElementId,
  type LearnedActiveSkill,
  type LearnedBuffSkill,
  type LegendaryEffectId,
  type ManualId,
  type RelicId,
  type SetBonusId,
  type SimEvent,
  type SimInput,
  type SimSetup,
  type SkillTag,
} from "../../src/contracts/index.ts";
import type { RuntimeContext } from "../../src/sim/context.ts";
import {
  createBossRegistry,
  createEnemyRegistry,
  createFixtureSetup,
  createIdleInput,
  createSim,
  createSkillRegistry,
  FIXTURE_HERO,
  FIXTURE_STATS,
  registerHuyenLoiSkills,
  registerLietHoaSkills,
  type ActiveSkillDefinition,
  type BossDefinition,
  type EnemyDefinition,
  type SimContent,
} from "../../src/sim/index.ts";

export const DUMMY = "enemy:fixtureChaser";
export const METAL = "enemy:fixtureCaster";
export const BOSS = "traiChuHacLam";
export const DUMMY_HP = 1e8;

export const VOLLEY = "hoaTienLienChau";
export const BOOMERANG = "phiDaoHoiToan";
export const DASH_SKILL = "xichViemXung";

const stationary = {
  element: "tho",
  radius: 16,
  moveSpeed: 0,
  armor: 0,
  xpReward: 0,
  behavior: { update: () => {} },
} as const;

const dummy: EnemyDefinition = {
  ...stationary,
  id: DUMMY,
  archetype: "chaser",
  firstWave: 1,
  lastWave: 30,
  spawnWeight: 1,
  hpWeight: 1,
};

const metal: EnemyDefinition = { ...dummy, id: METAL, element: "kim" };

const boss: BossDefinition = {
  ...stationary,
  id: BOSS,
  phaseThresholds: [],
};

export const STAGGER = "viemBocTram";

function shooter(
  id: ActiveSkillDefinition["id"],
  tags: readonly SkillTag[],
  speeds: readonly number[],
): ActiveSkillDefinition {
  return {
    kind: "active",
    id,
    element: "tho",
    tags,
    cooldownSeconds: 1,
    aoeRadius: null,
    baseDamage: 10,
    damagePerLevel: 0,
    phases: { windup: 0.05, active: 0.05, recovery: 0.05 },
    range: 300,
    onActivate(ctx, cast) {
      const request = ctx.projectileRequest;
      for (const speed of speeds) {
        request.x = ctx.hero.x;
        request.z = ctx.hero.z;
        request.directionRadians = cast.facingRadians;
        request.speed = speed;
        request.radius = 8;
        request.lifeSeconds = 8;
        request.damage = cast.damage;
        request.splashRadius = 0;
        request.pierce = 0;
        ctx.spawnProjectile(cast);
      }
    },
  };
}

const dashSkill: ActiveSkillDefinition = {
  ...shooter(DASH_SKILL, ["dash"], [600]),
  range: 100,
};

const staggerSkill: ActiveSkillDefinition = {
  ...shooter(STAGGER, ["projectile", "multi-hit"], [600, 400, 200, 40, 25]),
  cooldownSeconds: 30,
};

function arenaContent(school: GearLoadout["school"]): SimContent {
  const volley = [600, 600, 600, 600, 600];
  const skills =
    school === "lietHoa"
      ? registerLietHoaSkills(createSkillRegistry())
      : registerHuyenLoiSkills(createSkillRegistry())
          .register(shooter(VOLLEY, ["projectile", "multi-hit"], volley))
          .register(shooter(BOOMERANG, ["boomerang"], [600]))
          .register(staggerSkill)
          .register(dashSkill);
  return {
    skills,
    enemies: createEnemyRegistry().register(dummy).register(metal),
    bosses: createBossRegistry().register(boss),
  };
}

export interface GearLoadout {
  readonly school?: "lietHoa";
  readonly legendaries?: readonly LegendaryEffectId[];
  readonly sets?: readonly SetBonusId[];
  readonly relic?: RelicId;
  readonly manuals?: readonly ManualId[];
  readonly weapon?: ElementId;
  readonly actives?: readonly (
    | LearnedActiveSkill["skillId"]
    | LearnedActiveSkill
  )[];
  readonly buffs?: readonly LearnedBuffSkill["skillId"][];
  readonly maxHp?: number;
  readonly heroLevel?: number;
  readonly critChance?: number;
  readonly lifeSteal?: number;
  readonly damageMultiplier?: number;
  readonly resolved?: Pick<
    SimSetup,
    "runModifiers" | "shieldPct" | "radiusPct"
  >;
}

export interface TickEvent {
  readonly tick: number;
  readonly event: SimEvent;
}

export function createGearArena(loadout: GearLoadout = {}) {
  const maxHp = loadout.maxHp ?? 1000;
  const hero = {
    ...FIXTURE_HERO,
    sectId: loadout.school ?? FIXTURE_HERO.sectId,
    hp: maxHp,
    level: loadout.heroLevel ?? FIXTURE_HERO.level,
    activeSkills: (loadout.actives ?? []).map((active) =>
      typeof active === "string"
        ? { skillId: active, level: 1 as const, variantId: null }
        : active,
    ),
    buffSkills: (loadout.buffs ?? []).map((skillId) => ({
      skillId,
      level: 1 as const,
    })),
  };
  const base = createFixtureSetup(1, seedRngState(1, "combat"), hero);
  const sim = createSim(
    {
      ...base,
      wave: { ...base.wave, totalHp: 4e9 },
      stats: {
        ...FIXTURE_STATS,
        maxHp,
        damageMultiplier: loadout.damageMultiplier ?? 1,
        critChance: loadout.critChance ?? 0,
        lifeSteal: loadout.lifeSteal ?? 0,
      },
      legendaryEffectIds: [...(loadout.legendaries ?? [])],
      setBonusIds: [...(loadout.sets ?? [])],
      manualIds: [...(loadout.manuals ?? [])],
      relicId: loadout.relic ?? null,
      weaponElement: loadout.weapon ?? null,
      ...loadout.resolved,
    },
    arenaContent(loadout.school),
  );
  const rt = (sim as unknown as { runtime: RuntimeContext }).runtime;
  rt.spawnPlan.spawned = rt.spawnPlan.kinds.length;
  rt.spawnEnemy(DUMMY, ARENA_BOUNDS.minX, ARENA_BOUNDS.minZ);
  const input = createIdleInput();
  const spawn = (
    x: number,
    z: number,
    kind: typeof DUMMY | typeof METAL | typeof BOSS = DUMMY,
  ) => {
    const slot = rt.spawnEnemy(kind, x, z);
    return { slot, uid: rt.enemies.buffer.uid[slot]! };
  };
  const run = (ticks: number, overrides: Partial<SimInput> = {}) => {
    const events: TickEvent[] = [];
    const collect = () => {
      const tick = sim.snapshot.tick;
      sim.drainEvents((event) => events.push({ tick, event: { ...event } }));
    };
    for (let step = 0; step < ticks; step += 1) {
      collect();
      sim.step({ ...input, ...overrides });
      collect();
    }
    return events;
  };
  return { sim, rt, spawn, run };
}

export function hitsIn(events: readonly TickEvent[], uid?: number) {
  return events.flatMap(({ tick, event }) =>
    event.type === "enemyDamaged" &&
    (uid === undefined || event.enemyUid === uid)
      ? [{ tick, uid: event.enemyUid, amount: event.amount }]
      : [],
  );
}

export function triggersIn(
  events: readonly TickEvent[],
  effectId: LegendaryEffectId,
): number[] {
  return events.flatMap(({ tick, event }) =>
    event.type === "legendaryTriggered" && event.effectId === effectId
      ? [tick]
      : [],
  );
}

export function seconds(value: number): number {
  return Math.round(value * 60);
}
