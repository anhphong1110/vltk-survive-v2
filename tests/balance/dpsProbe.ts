import {
  FIXED_DT_SECONDS,
  SECT_SPECS,
  seedRngState,
  SIM_TICK_HZ,
  type ElementId,
  type HeroState,
} from "../../src/contracts/index.ts";
import {
  createIdleInput,
  createSim,
  createSimContent,
  type EnemyDefinition,
  type SimContent,
} from "../../src/sim/index.ts";
import type { Loadout } from "./types.ts";

const PROBE_SECONDS = 20;
const PROBE_TICKS = PROBE_SECONDS * SIM_TICK_HZ;
const DUMMY_HP = 1e12;
const DUMMY_DISTANCE_SU = 60;

function dummyEnemy(element: ElementId): EnemyDefinition {
  return {
    id: "enemy:balanceDummy",
    archetype: "chaser",
    element,
    radius: 16,
    moveSpeed: 0,
    armor: 0,
    xpReward: 0,
    firstWave: 1,
    lastWave: 30,
    spawnWeight: 1,
    hpWeight: 1,
    behavior: {
      onSpawn(ctx, slot) {
        const { buffer } = ctx.enemies;
        buffer.x[slot] = ctx.hero.x + DUMMY_DISTANCE_SU;
        buffer.z[slot] = ctx.hero.z;
        buffer.previousX[slot] = buffer.x[slot]!;
        buffer.previousZ[slot] = buffer.z[slot]!;
      },
      update() {},
    },
  };
}

function probeContent(content: SimContent, element: ElementId): SimContent {
  const probe = createSimContent();
  for (const skill of content.skills.all()) probe.skills.register(skill);
  probe.enemies.register(dummyEnemy(element));
  return probe;
}

export function probeSingleTargetDps(
  content: SimContent,
  hero: HeroState,
  loadout: Loadout,
  seed: number,
): number {
  const element = SECT_SPECS[hero.sectId].element;
  const sim = createSim(
    {
      wave: {
        wave: 1,
        morphology: "standard",
        totalHp: DUMMY_HP,
        enemyCount: 1,
        targetAlive: 1,
        goldBudget: 0,
      },
      hero: { ...hero, hp: loadout.stats.maxHp },
      stats: loadout.stats,
      ...loadout.modifiers,
      legendaryEffectIds: [],
      setBonusIds: [],
      manualIds: [],
      relicId: null,
      combatRng: seedRngState(seed, "combat"),
    },
    probeContent(content, element),
  );
  const input = createIdleInput();
  input.buffSlot0 = true;
  input.buffSlot1 = true;
  let damage = 0;
  for (let tick = 0; tick < PROBE_TICKS; tick += 1) {
    sim.step(input);
    sim.drainEvents((event) => {
      if (event.type === "enemyDamaged") damage += event.amount;
    });
  }
  return damage / (PROBE_TICKS * FIXED_DT_SECONDS);
}
