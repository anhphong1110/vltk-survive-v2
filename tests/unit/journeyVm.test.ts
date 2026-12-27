import type { VNode } from "preact";
import { describe, expect, test, vi } from "vitest";
import {
  EVENTS,
  goldBudget,
  MAX_ACTIVE_SKILL_SLOTS,
  MAX_BUFF_SKILL_SLOTS,
  MAX_SKILL_LEVEL,
  SECT_SPECS,
  skillVariantId,
  type EventId,
  type SkillLevel,
  type RunState,
} from "../../src/contracts/index.ts";
import { EVENT_SPECS_BY_ID } from "../../src/data/events.ts";
import { routeOfferAfter } from "../../src/rules/routes.ts";
import { WaveSession } from "../../src/render/loop/waveSession.ts";
import { createSaveStore, MemoryStorageAdapter } from "../../src/save/index.ts";
import {
  createGameContent,
  createSimulatedGear,
  Run,
} from "../../src/sim/index.ts";
import { PathMapScreen } from "../../src/ui/screens/PathMap.tsx";
import { AppModel } from "../../src/view-models/app/appModel.ts";
import { statsVm } from "../../src/view-models/inventory/statsVm.ts";
import { runState, SEED } from "./runState.fixtures.ts";

const STATS = { autoAim: true, fps: 60, drawCalls: 0 };
const content = createGameContent();
const loadout = createSimulatedGear(content);

function createApp(overrides: Partial<RunState>) {
  const session = new WaveSession(1, loadout);
  const model = new AppModel({
    session,
    store: createSaveStore(new MemoryStorageAdapter()),
    touch: false,
    nextSeed: () => 11,
    applyAutoAim: () => {},
  });
  const restore = runState(overrides);
  model.loadRun(new Run({ seed: SEED, content, loadout, restore }));
  return { model, session, vm: () => model.view(STATS) };
}

function hero(hp: number): RunState["hero"] {
  return { ...runState().hero, hp };
}

function atEvent(eventId: EventId, overrides: Partial<RunState> = {}) {
  const optionCount = EVENT_SPECS_BY_ID[eventId].choices.length;
  return createApp({
    phase: "event",
    wave: 15,
    seenEvents: [...EVENTS],
    eventOffer: { eventId, optionCount },
    ...overrides,
  });
}

function offerOf(app: ReturnType<typeof createApp>) {
  const { event } = app.vm();
  if (event?.kind !== "offer") throw new Error("no event offer");
  return event;
}

type Node = VNode<Record<string, unknown> & { children?: unknown }>;

function elements(node: unknown): Node[] {
  if (Array.isArray(node)) return node.flatMap(elements);
  if (typeof node !== "object" || node === null) return [];
  const { type, props } = node as Node;
  if (typeof type === "function" && type.name === "Branch") {
    return elements((type as (input: unknown) => unknown)(props));
  }
  return [node as Node, ...elements(props.children)];
}

describe("path map view", () => {
  const fork = () =>
    createApp({ phase: "pathMap", wave: 2, routeOffer: routeOfferAfter(2) });

  test("previews the real rewards of both branches", () => {
    const { vm } = fork();
    const map = vm().pathMap!;

    expect(map.waves).toBe("M3–4");
    expect(map.destination).toBe("Trùm M5");
    expect(map.branches[0]!.rewards.map((reward) => reward.text)).toEqual([
      `+${Math.round(0.25 * goldBudget(2))} vàng`,
      "+1 cường hóa ô Vũ khí",
    ]);
    expect(map.branches[1]!.rewards.map((reward) => reward.icon)).toEqual([
      "rest",
      "event",
    ]);
    expect(vm().shop).toBeNull();
  });

  test("does not claim full HP before an event that may cost some", () => {
    const app = createApp({
      phase: "pathMap",
      wave: 2,
      routeOffer: routeOfferAfter(2),
      hero: hero(1000),
    });

    expect(app.vm().pathMap!.branches[1]!.rewards[0]!.text).toBe(
      "Hồi +25% HP (hoặc Tĩnh tọa +5% Max HP)",
    );
  });

  test("lists a shuffled offer in its order with the spec's indexes", () => {
    const offer = routeOfferAfter(2)!;
    const [first, second] = offer.branches;
    const routeOffer = { ...offer, branches: [second, first] as const };

    const { vm } = createApp({ phase: "pathMap", wave: 2, routeOffer });

    expect(
      vm().pathMap!.branches.map(({ index, morphology }) => [
        index,
        morphology.icon,
      ]),
    ).toEqual([
      [1, second.morphology],
      [0, first.morphology],
    ]);
  });

  test("numbers and focuses cards by position but chooses by index", () => {
    const offer = routeOfferAfter(2)!;
    const [first, second] = offer.branches;
    const routeOffer = { ...offer, branches: [second, first] as const };
    const app = createApp({ phase: "pathMap", wave: 2, routeOffer });
    const dispatch = vi.fn();

    const screen = PathMapScreen({ vm: app.vm(), dispatch });
    const buttons = elements(screen).filter(({ type }) => type === "button");

    expect(
      buttons.map(({ props }) => [
        String(props["aria-label"]).split(":")[0],
        props["data-primary"],
      ]),
    ).toEqual([
      ["Chọn nhánh 0", true],
      ["Chọn nhánh 1", undefined],
    ]);
    const headings = elements(screen).filter(({ type }) => type === "h2");
    expect([headings[0]!.props.children].flat().join("")).toMatch(/^Nhánh 0 /);

    (buttons[0]!.props.onClick as () => void)();
    expect(dispatch).toHaveBeenCalledWith({
      type: "chooseRoute",
      branchIndex: 1,
    });
  });

  test("opens the next screen after a branch is chosen", () => {
    const { model, vm } = fork();

    model.dispatch({ type: "chooseRoute", branchIndex: 0 });

    expect(vm().pathMap).toBeNull();
    expect(vm().shop).not.toBeNull();
  });
});

describe("event view", () => {
  test("locks what the hero cannot pay for and says why", () => {
    const poor = offerOf(atEvent("thuongNhanHacThi", { gold: 0 }));
    const price = Math.min(340, Math.round(0.7 * goldBudget(15)));
    expect(poor.options[0]!.blocked).toBe(`Thiếu vàng (cần ${price}g)`);

    const hurt = offerOf(atEvent("homDoBiNguyen", { hero: hero(2) }));
    expect(hurt.options[0]!.blocked).toBe("Không đủ HP (cần còn ≥1 HP)");
    expect(hurt.declineIndex).toBe(2);
  });

  test("lists every reason a choice is locked", () => {
    const app = atEvent("thuongNhanHacThi", { gold: 0, hero: hero(2) });

    expect(offerOf(app).options[0]!.blocked).toMatch(
      /^Không đủ HP .+ · Thiếu vàng /,
    );
  });

  test("locks a level reward when no skill is left to raise", () => {
    const { activeSkills, buffSkills } = SECT_SPECS.huyenLoi;
    const maxed = {
      ...hero(500),
      activeSkills: activeSkills
        .slice(0, MAX_ACTIVE_SKILL_SLOTS)
        .map((skillId) => ({
          skillId,
          level: MAX_SKILL_LEVEL as SkillLevel,
          variantId: skillVariantId(skillId, "a"),
        })),
      buffSkills: buffSkills
        .slice(0, MAX_BUFF_SKILL_SLOTS)
        .map((skillId) => ({
          skillId,
          level: MAX_SKILL_LEVEL as SkillLevel,
        })),
    };
    const app = atEvent("tanQuyenCamThuat", { hero: maxed });

    expect(offerOf(app).options[0]!.blocked).toBe(
      "Không còn chiêu để học hoặc nâng cấp",
    );
    app.model.dispatch({ type: "chooseEvent", optionIndex: 0 });
    expect(app.session.run.phase).toBe("event");
  });

  test("shows the max HP that meditation turns a bonus into", () => {
    const boons = { maxHp: 0, maxHpPct: 0.2 };
    const app = atEvent("suoiLinhDuoc", { boons, hero: hero(1000) });
    const before = app.session.run.maxHp;
    const preview = offerOf(app).options[0]!.gains[0];

    app.model.dispatch({ type: "chooseEvent", optionIndex: 0 });

    const gained = app.session.run.maxHp - before;
    expect(gained).toBeGreaterThan(30);
    expect(preview).toBe(`${gained} Max HP vĩnh viễn (đã đầy máu)`);
    expect(app.vm().event).toMatchObject({
      rows: [{ text: `+${gained} Max HP vĩnh viễn` }],
    });
  });

  test("separates losses from gains and warns about low HP", () => {
    const event = offerOf(
      atEvent("khoBauHoangPhe", { hero: hero(150), pendingRest: true }),
    );
    const [vault, hall] = event.options;

    expect(vault!.losses).toHaveLength(2);
    expect(vault!.gains).toEqual(["1 món [TRUYỀN THUYẾT]"]);
    expect(vault!.hpCost!.danger).toBe(true);
    expect(event.restFollows).toBe(true);
    expect(hall!.goldCost).toBe(0);
  });

  test("shows the drawn item before moving on to the shop", () => {
    const app = atEvent("homDoBiNguyen", { hero: hero(500) });

    app.model.dispatch({ type: "chooseEvent", optionIndex: 0 });

    const { event, shop } = app.vm();
    expect(event).toMatchObject({ kind: "result", rows: [{ kind: "gear" }] });
    expect(shop).toBeNull();

    app.model.dispatch({ type: "continueEvent" });
    expect(app.vm().event).toBeNull();
    expect(app.vm().shop).not.toBeNull();
  });

  test("goes straight to the level-up cards", () => {
    const app = atEvent("tanQuyenCamThuat", { hero: hero(500) });

    app.model.dispatch({ type: "chooseEvent", optionIndex: 0 });

    expect(app.vm().event).toBeNull();
    expect(app.vm().levelUp).not.toBeNull();
  });

  test("queues level-up until event result is dismissed and blocks premature picks", () => {
    const donor = atEvent("tanQuyenCamThuat", { hero: hero(500) });
    donor.model.dispatch({ type: "chooseEvent", optionIndex: 0 });
    const levelUpOffer = donor.session.run.levelUpOffer!;

    const app = atEvent("homDoBiNguyen", {
      hero: hero(500),
      pendingLevelUps: 1,
      levelUpOffer,
    });
    expect(app.vm().event?.kind).toBe("offer");
    expect(app.vm().levelUp).toBeNull();

    app.model.dispatch({ type: "chooseEvent", optionIndex: 0 });
    expect(app.vm().event?.kind).toBe("result");
    expect(app.vm().levelUp).toBeNull();

    app.model.dispatch({ type: "chooseLevelUp", index: 0 });
    expect(app.session.run.pendingLevelUps).toBe(1);
    expect(app.session.run.levelUpOffer).not.toBeNull();

    app.model.dispatch({ type: "continueEvent" });
    expect(app.vm().event).toBeNull();
    expect(app.vm().levelUp).not.toBeNull();

    app.model.dispatch({ type: "chooseLevelUp", index: 0 });
    expect(app.vm().levelUp).toBeNull();
    expect(app.session.run.pendingLevelUps).toBe(0);
  });

  test("ignores choices while the pause menu is open", () => {
    const app = atEvent("tanQuyenCamThuat");
    app.model.dispatch({ type: "pause" });

    app.model.dispatch({ type: "declineEvent" });

    expect(app.session.run.phase).toBe("event");
  });
});

describe("rest view", () => {
  const resting = (hp: number) =>
    createApp({ phase: "rest", pendingRest: true, hero: hero(hp) });

  test("previews both rests and moves on to the shop", () => {
    const app = resting(100);
    const [recover, meditate] = app.vm().rest!.options;
    const gained = Math.round(app.session.run.maxHp * 0.05);
    expect(recover!.blocked).toBeNull();
    expect(meditate!.gain).toContain(`+${gained} Max HP`);

    app.model.dispatch({ type: "takeRest", choice: "recover" });

    expect(app.vm().rest).toBeNull();
    expect(app.vm().shop).not.toBeNull();
  });

  test("locks recovery at full HP", () => {
    const full = resting(Math.round(resting(100).session.run.maxHp));

    expect(full.vm().rest!.options[0]!.blocked).toBe("Đã đầy máu");
    expect(full.vm().rest!.options[1]!.blocked).toBeNull();
  });
});

describe("stats from the journey", () => {
  test("counts boons on top of gear max HP", () => {
    const state = runState({ boons: { maxHp: 30, maxHpPct: 0.05 } });
    const maxHpOf = (source: RunState) =>
      Number(statsVm(source).totals[0]!.value);

    const expected = (maxHpOf(runState()) + 30) * 1.05;
    expect(Math.abs(maxHpOf(state) - expected)).toBeLessThanOrEqual(1);
  });
});
