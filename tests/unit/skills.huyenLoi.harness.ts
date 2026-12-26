import {
  seedRngState,
  type LearnedActiveSkill,
  type LearnedBuffSkill,
  type SimEvent,
  type SimInput,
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
  type BossDefinition,
  type EnemyDefinition,
  type SimContent,
} from "../../src/sim/index.ts";

export const DUMMY = "enemy:fixtureChaser";
export const BOSS = "traiChuHacLam";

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

const boss: BossDefinition = {
  ...stationary,
  id: BOSS,
  phaseThresholds: [],
};

function arenaContent(): SimContent {
  return {
    skills: registerHuyenLoiSkills(createSkillRegistry()),
    enemies: createEnemyRegistry().register(dummy),
    bosses: createBossRegistry().register(boss),
  };
}

export interface Loadout {
  readonly actives?: LearnedActiveSkill[];
  readonly buffs?: LearnedBuffSkill[];
  readonly attackSpeed?: number;
}

export interface TickEvent {
  readonly tick: number;
  readonly event: SimEvent;
}

export function createArena(loadout: Loadout) {
  const hero = {
    ...FIXTURE_HERO,
    activeSkills: loadout.actives ?? [],
    buffSkills: loadout.buffs ?? [],
  };
  const base = createFixtureSetup(1, seedRngState(1, "combat"), hero);
  const sim = createSim(
    {
      ...base,
      wave: { ...base.wave, totalHp: 4e9 },
      stats: {
        ...FIXTURE_STATS,
        damageMultiplier: 1,
        attackSpeedMultiplier: loadout.attackSpeed ?? 1,
        critChance: 0,
        lifeSteal: 0,
      },
    },
    arenaContent(),
  );
  const rt = (sim as unknown as { runtime: RuntimeContext }).runtime;
  rt.spawnPlan.spawned = rt.spawnPlan.kinds.length;
  const input = createIdleInput();
  const spawn = (x: number, z: number, kind: typeof DUMMY | typeof BOSS = DUMMY) => {
    const slot = rt.spawnEnemy(kind, x, z);
    return { slot, uid: rt.enemies.buffer.uid[slot]! };
  };
  const run = (ticks: number, overrides: Partial<SimInput> = {}) => {
    const events: TickEvent[] = [];
    for (let step = 0; step < ticks; step += 1) {
      sim.step({ ...input, ...overrides });
      const tick = sim.snapshot.tick;
      sim.drainEvents((event) =>
        events.push({ tick, event: { ...event } }),
      );
    }
    return events;
  };
  return { sim, rt, spawn, run };
}

export function hitsIn(events: readonly TickEvent[]) {
  return events.flatMap(({ tick, event }) =>
    event.type === "enemyDamaged"
      ? [{ tick, uid: event.enemyUid, amount: event.amount }]
      : [],
  );
}
