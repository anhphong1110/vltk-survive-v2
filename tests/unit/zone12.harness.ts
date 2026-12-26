import {
  seedRngState,
  type AffixId,
  type HostileKindId,
  type SimEvent,
} from "../../src/contracts/index.ts";
import { waveBudget } from "../../src/rules/waveBudget.ts";
import type { RuntimeContext } from "../../src/sim/context.ts";
import {
  createFixtureContent,
  createFixtureSetup,
  createIdleInput,
  createSim,
  FIXTURE_HERO,
  FIXTURE_STATS,
  registerZone12Content,
  type SimContent,
} from "../../src/sim/index.ts";

export const HERO_HP = 1e7;

export interface ArenaOptions {
  readonly wave?: number;
  readonly morphology?: "standard" | "boss" | "elite";
  readonly seed?: number;
  readonly affixPool?: readonly AffixId[];
  readonly register?: (content: SimContent) => SimContent;
}

export function createArena(options: ArenaOptions = {}) {
  const {
    wave = 1,
    morphology = "standard",
    seed = 1,
    affixPool,
    register = registerZone12Content,
  } = options;
  const hero = {
    ...FIXTURE_HERO,
    hp: HERO_HP,
    activeSkills: [],
    buffSkills: [],
  };
  const base = createFixtureSetup(1, seedRngState(seed, "combat"), hero);
  const sim = createSim(
    {
      ...base,
      wave: { ...waveBudget(wave, morphology), totalHp: 4e6, affixPool },
      stats: {
        ...FIXTURE_STATS,
        maxHp: HERO_HP,
        damageMultiplier: 1,
        critChance: 0,
        lifeSteal: 0,
      },
    },
    register(createFixtureContent()),
  );
  const rt = (sim as unknown as { runtime: RuntimeContext }).runtime;
  rt.spawnPlan.spawned =
    affixPool === undefined ? rt.spawnPlan.kinds.length : 0;
  const input = createIdleInput();

  const spawn = (kind: HostileKindId, x: number, z = 0) =>
    rt.enemies.buffer.uid[rt.spawnEnemy(kind, x, z)]!;

  const run = (ticks: number) => {
    const events: SimEvent[] = [];
    for (let step = 0; step < ticks; step += 1) {
      sim.step(input);
      sim.drainEvents((event) => events.push({ ...event }));
    }
    return events;
  };

  const seconds = (duration: number) => run(Math.round(duration * 60));

  const runUntil = (done: () => boolean, maxTicks = 1200) => {
    const events: SimEvent[] = [];
    for (let step = 0; step < maxTicks && !done(); step += 1) {
      events.push(...run(1));
    }
    if (!done()) throw new Error("Condition was never met");
    return events;
  };

  const slotOf = (uid: number) => rt.enemies.slotOfUid(uid);
  const alive = (uid: number) => rt.enemies.isAlive(slotOf(uid));
  const xOf = (uid: number) => rt.enemies.buffer.x[slotOf(uid)]!;
  const zOf = (uid: number) => rt.enemies.buffer.z[slotOf(uid)]!;
  const moveHero = (x: number, z = 0) => {
    rt.snapshot.hero.x = x;
    rt.snapshot.hero.z = z;
  };
  const telegraphExtents = () =>
    Array.from({ length: rt.telegraphs.count }, (_, slot) => [
      rt.telegraphs.buffer.extentA[slot]!,
      rt.telegraphs.buffer.extentB[slot]!,
    ]);

  return {
    sim,
    rt,
    spawn,
    run,
    seconds,
    runUntil,
    slotOf,
    alive,
    xOf,
    zOf,
    moveHero,
    telegraphExtents,
  };
}

export type Arena = ReturnType<typeof createArena>;

export function ofType<Type extends SimEvent["type"]>(
  events: readonly SimEvent[],
  type: Type,
): Extract<SimEvent, { type: Type }>[] {
  return events.filter(
    (event): event is Extract<SimEvent, { type: Type }> => event.type === type,
  );
}

export function countsAsHit(events: readonly SimEvent[]): number {
  return ofType(events, "heroDamaged").length;
}
