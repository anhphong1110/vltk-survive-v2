import { describe, expect, test } from "vitest";
import {
  canTransition,
  MAX_ACTIVE_SKILL_SLOTS,
  MAX_BUFF_SKILL_SLOTS,
  ROUTE_FORKS,
  SECT_SPECS,
  SECTS,
  STAT_SHOP_CAPS,
  type EventId,
  type RunState,
  type SectId,
} from "../../src/contracts/index.ts";
import { EVENT_SPECS, EVENT_SPECS_BY_ID } from "../../src/data/events.ts";
import { MANUAL_SPECS } from "../../src/data/gear/manuals.ts";
import { choiceRefusals, eventCosts } from "../../src/rules/events.ts";
import { routeOfferAfter } from "../../src/rules/routes.ts";
import type { Run } from "../../src/sim/run.ts";
import { startingHero } from "../../src/sim/run/heroStart.ts";
import { restoreRun } from "./qa.harness.ts";
import { runState } from "./runState.fixtures.ts";

const FORK_WAVES = ROUTE_FORKS.map((fork) => fork.afterWave);
const ALL_EVENTS = EVENT_SPECS.map((spec) => spec.id);
const FULL_HP = 1e6;

type Command = (run: Run) => boolean;

interface Walk {
  readonly launches: RunState[];
  readonly visited: Set<string>;
}

function heroOf(sectId: SectId): RunState["hero"] {
  return { ...startingHero(sectId), level: 6, hp: FULL_HP };
}

function commandsOf(run: Run): Command[] {
  switch (run.phase) {
    case "levelUp":
      return run.levelUpOffer!.options.map((_, index) => (next) => {
        next.chooseLevelUp(index);
        return true;
      });
    case "pathMap":
      return [
        (next) => next.chooseRoute(0).ok,
        (next) => next.chooseRoute(1).ok,
      ];
    case "event":
      return [
        ...Array.from(
          { length: run.journey.eventOffer!.optionCount },
          (_, index): Command =>
            (next) =>
              next.resolveEvent(index).ok,
        ),
        (next) => next.declineEvent().ok,
      ];
    case "rest":
      return [
        (next) => next.takeRest("recover").ok,
        (next) => next.takeRest("meditate").ok,
      ];
    default:
      return [];
  }
}

function launchNextWave(run: Run, walk: Walk): void {
  expect(run.journey.pendingRest).toBe(false);
  expect(run.shop).not.toBeNull();
  expect(run.canStartNextWave).toBe(true);
  walk.launches.push(run.state());
  const { wave } = run;
  run.startNextWave();
  expect(run.phase).toBe("combat");
  expect(run.wave).toBe(wave + 1);
}

function explore(state: RunState, walk: Walk): void {
  const key = JSON.stringify(state);
  if (walk.visited.has(key)) return;
  walk.visited.add(key);
  const run = restoreRun(state);
  if (run.phase === "shop") return launchNextWave(run, walk);
  if (run.journey.pendingRest) expect(() => run.startNextWave()).toThrow();
  let accepted = 0;
  for (const command of commandsOf(run)) {
    const next = restoreRun(state);
    const before = next.state();
    if (!command(next)) {
      expect(next.state()).toEqual(before);
      continue;
    }
    accepted += 1;
    if (next.phase !== before.phase) {
      const step = `${before.phase} -> ${next.phase}`;
      expect(canTransition(before.phase, next.phase), step).toBe(true);
    }
    if (next.phase === "shop") expect(next.journey.pendingRest).toBe(false);
    explore(next.state(), walk);
  }
  expect(accepted, `stuck in ${run.phase}`).toBeGreaterThan(0);
}

function walkFrom(state: RunState): Walk {
  const walk: Walk = { launches: [], visited: new Set() };
  explore(restoreRun(state).state(), walk);
  expect(walk.launches.length).toBeGreaterThan(0);
  return walk;
}

function forkState(
  sectId: SectId,
  wave: number,
  seenEvents: readonly EventId[],
): RunState {
  return runState({
    phase: "pathMap",
    wave,
    hero: heroOf(sectId),
    routeOffer: routeOfferAfter(wave),
    seenEvents,
  });
}

describe.each(SECTS)("forks as %s", (sect) => {
  test.each(FORK_WAVES)(
    "every branch after wave %i reaches the next wave",
    (wave) => {
      const { launches } = walkFrom(forkState(sect, wave, []));
      const taken = launches.map(
        (end) => end.routeChoices.at(-1)!.branch.morphology,
      );
      expect(new Set(taken)).toEqual(
        new Set(routeOfferAfter(wave)!.branches.map((b) => b.morphology)),
      );
    },
  );

  test("a fork with every event already seen skips straight past it", () => {
    for (const wave of FORK_WAVES) {
      const { launches } = walkFrom(forkState(sect, wave, ALL_EVENTS));
      for (const end of launches) {
        expect(end.eventOffer).toBeNull();
        expect(end.seenEvents).toEqual(ALL_EVENTS);
      }
    }
  });
});

const EVENT_CASES = EVENT_SPECS.flatMap((spec) =>
  SECTS.map((sect) => [spec.id, sect] as const),
);

function eventState(
  id: EventId,
  sectId: SectId,
  overrides: Partial<RunState> = {},
): RunState {
  const spec = EVENT_SPECS_BY_ID[id];
  return runState({
    phase: "event",
    wave: FORK_WAVES.find((wave) => wave >= spec.firstWave)!,
    hero: heroOf(sectId),
    eventOffer: { eventId: id, optionCount: spec.choices.length },
    seenEvents: [id],
    ...overrides,
  });
}

function refusalsAt(state: RunState, index: number): readonly string[] {
  const run = restoreRun(state);
  const { choices } = EVENT_SPECS_BY_ID[state.eventOffer!.eventId];
  return choiceRefusals(run.state(), choices[index]!, run.journeyContext());
}

describe.each(EVENT_CASES)("event %s as %s", (id, sect) => {
  const rich = eventState(id, sect);
  const { hero, wave } = rich;
  const probe = restoreRun(rich);
  const context = probe.journeyContext();

  test.each([false, true])(
    "every choice leaves the camp (rest pending: %s)",
    (pendingRest) => {
      for (const overrides of [
        {},
        { gold: 0 },
        { hero: { ...hero, hp: 1 } },
        { gold: 0, hero: { ...hero, hp: 1 } },
      ]) {
        walkFrom(eventState(id, sect, { ...overrides, pendingRest }));
      }
    },
  );

  test("gold and hp gates hold exactly at their boundary", () => {
    for (const [index, choice] of EVENT_SPECS_BY_ID[id].choices.entries()) {
      const { gold, hp } = eventCosts(choice, wave, context);
      const exact = { gold, hero: { ...hero, hp: hp > 0 ? hp + 1 : FULL_HP } };
      expect(refusalsAt(eventState(id, sect, exact), index)).toEqual([]);
      walkFrom(eventState(id, sect, exact));
      if (gold > 0) {
        const short = eventState(id, sect, { gold: gold - 1 });
        expect(refusalsAt(short, index)).toEqual(["notEnoughGold"]);
        expect(restoreRun(short).resolveEvent(index).ok).toBe(false);
      }
      if (hp > 0) {
        const lethal = eventState(id, sect, { hero: { ...hero, hp } });
        expect(refusalsAt(lethal, index)).toEqual(["notEnoughHp"]);
        expect(restoreRun(lethal).resolveEvent(index).ok).toBe(false);
      }
    }
  });
});

describe("events with every gated reward exhausted", () => {
  test.each(SECTS)("can still be left as %s", (sect) => {
    const { activeSkills, buffSkills } = SECT_SPECS[sect];
    const maxed: RunState["hero"] = {
      ...heroOf(sect),
      activeSkills: activeSkills
        .slice(0, MAX_ACTIVE_SKILL_SLOTS)
        .map((skillId) => ({ skillId, level: 5, variantId: null })),
      buffSkills: buffSkills
        .slice(0, MAX_BUFF_SKILL_SLOTS)
        .map((skillId) => ({ skillId, level: 5 })),
    };
    const exhausted: Partial<RunState> = {
      hero: maxed,
      manualIds: MANUAL_SPECS.map((manual) => manual.id),
      potions: { ...STAT_SHOP_CAPS },
      slotEnhance: { weapon: 8, robe: 8, hat: 8, boots: 8, charm: 8 },
      pendingRest: true,
    };
    const refused = new Set<string>();
    for (const id of ALL_EVENTS) {
      const state = eventState(id, sect, exhausted);
      for (const index of EVENT_SPECS_BY_ID[id].choices.keys()) {
        for (const reason of refusalsAt(state, index)) refused.add(reason);
      }
      walkFrom(state);
    }
    expect(refused).toContain("noEligibleReward");
    expect(refused).toContain("capReached");
  });
});

describe("event level-up into rest into shop", () => {
  const cases = [
    ["tanQuyenCamThuat", 0],
    ["anSiTruyenCong", 0],
  ] as const;

  test.each(cases)("%s resumes the pending rest", (id, index) => {
    for (const sect of SECTS) {
      const run = restoreRun(eventState(id, sect, { pendingRest: true }));
      expect(run.resolveEvent(index).ok).toBe(true);
      expect(run.phase).toBe("levelUp");
      expect(run.levelUpOffer!.resumePhase).toBe("rest");
      expect(() => run.startNextWave()).toThrow();
      const reloaded = restoreRun(run.checkpoint());
      while (reloaded.phase === "levelUp") reloaded.chooseLevelUp(0);
      expect(reloaded.phase).toBe("rest");
      expect(reloaded.journey.pendingRest).toBe(true);
      expect(reloaded.takeRest("meditate").ok).toBe(true);
      expect(reloaded.phase).toBe("shop");
      expect(reloaded.journey.pendingRest).toBe(false);
      reloaded.startNextWave();
      expect(reloaded.phase).toBe("combat");
    }
  });
});
