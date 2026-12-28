import { describe, expect, test } from "vitest";
import {
  RNG_STREAMS,
  SECTS,
  seedRngStreamStates,
  type SectId,
} from "../../src/contracts/index.ts";
import { offerRoute, routeOfferAfter } from "../../src/rules/routes.ts";
import {
  decide,
  newRun,
  playRun,
  reloadThroughStorage,
  restoreRun,
  type Reload,
} from "./qa.harness.ts";

const SEED = 20261226;
const COMBAT_TICKS = 180;

function outcome(seed: number, sect: SectId, reload?: Reload) {
  const { run, phases } = playRun(newRun(seed, sect), COMBAT_TICKS, reload);
  return {
    phases,
    waveResults: run.waveResults,
    goldEarned: run.goldEarned,
    seenEvents: run.journey.seenEvents,
    rng: run.state().rng,
    state: run.state(),
  };
}

describe("route stream", () => {
  const offered = (seed: number) =>
    offerRoute(2, seedRngStreamStates(seed).route).offer!.branches.map(
      (branch) => branch.morphology,
    );

  test("shuffles the fork order by seed", () => {
    const orders = new Set(
      Array.from({ length: 16 }, (_, seed) => offered(seed).join()),
    );
    expect([...orders].sort()).toEqual(["elite,swarm", "swarm,elite"]);
    expect(offered(SEED)).toEqual(offered(SEED));
  });

  test("an old runInProgress checkpoint at a fork still loads", () => {
    let run = newRun(SEED, SECTS[0]);
    while (run.phase !== "pathMap") run = decide(run, COMBAT_TICKS);
    const state = run.state();
    const untouched = seedRngStreamStates(SEED).route;
    const old = restoreRun({
      ...state,
      routeOffer: routeOfferAfter(state.wave),
      rng: { ...state.rng, route: untouched },
    });

    const loaded = reloadThroughStorage(old);

    expect(loaded.state()).toEqual(old.state());
    expect(loaded.chooseRoute(1).ok).toBe(true);
    expect(loaded.state().routeChoices.at(-1)!.branch).toEqual(
      routeOfferAfter(state.wave)!.branches[1],
    );
    expect(loaded.state().rng.route).toEqual(untouched);
  });
});

describe.each(SECTS)("seed determinism as %s", (sect) => {
  const first = outcome(SEED, sect);

  test("forks, events, rests, shops and level-ups draw from every stream", () => {
    expect(first.state.phase).toBe("victory");
    expect([...first.phases]).toEqual(
      expect.arrayContaining([
        "combat",
        "pathMap",
        "event",
        "rest",
        "shop",
      ]),
    );
    const seeded = seedRngStreamStates(SEED);
    const drawn = RNG_STREAMS.filter(
      (stream) =>
        JSON.stringify(first.rng[stream]) !== JSON.stringify(seeded[stream]),
    );
    expect(drawn).toEqual(RNG_STREAMS.filter((stream) => stream !== "loot"));
  });

  test("the same seed and commands repeat the run exactly", () => {
    const second = outcome(SEED, sect);
    expect(second.waveResults).toEqual(first.waveResults);
    expect(second.goldEarned).toBe(first.goldEarned);
    expect(second.seenEvents).toEqual(first.seenEvents);
    expect(Object.keys(second.rng).sort()).toEqual([...RNG_STREAMS].sort());
    expect(second.rng).toEqual(first.rng);
    expect(second.state).toEqual(first.state);
  });

  test("reloading the save before every command rerolls nothing", () => {
    const reloaded = outcome(SEED, sect, reloadThroughStorage);
    expect(reloaded.waveResults).toEqual(first.waveResults);
    expect(reloaded.goldEarned).toBe(first.goldEarned);
    expect(reloaded.seenEvents).toEqual(first.seenEvents);
    expect(reloaded.rng).toEqual(first.rng);
    expect(reloaded.state).toEqual(first.state);
  });

  test("another seed simulates different outcomes", () => {
    const other = outcome(SEED + 1, sect);
    expect(other.waveResults).not.toEqual(first.waveResults);
    expect(other.state.gold).not.toBe(first.state.gold);
    expect(other.state.gear).not.toEqual(first.state.gear);
    expect(other.seenEvents).not.toEqual(first.seenEvents);
  });
});
