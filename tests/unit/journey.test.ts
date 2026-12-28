import { describe, expect, test } from "vitest";
import {
  goldBudget,
  type EventId,
  type RunState,
} from "../../src/contracts/index.ts";
import {
  EVENT_SPECS,
  EVENT_SPECS_BY_ID,
} from "../../src/data/events.ts";
import { MANUAL_SPECS } from "../../src/data/gear/manuals.ts";
import { ROUTE_SPECS } from "../../src/data/routes.ts";
import {
  validateEventSpecs,
  validateRouteSpecs,
} from "../../src/data/schema/routes.ts";
import { noGoldSpent } from "../../src/rules/actions.ts";
import {
  canResolveEvent,
  declineEvent,
  eventCosts,
  offerEvent,
  resolveEvent,
} from "../../src/rules/events.ts";
import { previewEnhanceSlot } from "../../src/rules/forge.ts";
import {
  DROPPABLE_TEMPLATES,
  equippedLegendaryEffects,
} from "../../src/rules/gearInventory.ts";
import { canRest, takeRest } from "../../src/rules/rest.ts";
import { chooseRoute, routeOfferAfter } from "../../src/rules/routes.ts";
import { potionShopInfo } from "../../src/rules/shop.ts";
import { changedStreams, gearItem, runState } from "./runState.fixtures.ts";

const MAX_HP = 200;
const CONTEXT = { maxHp: MAX_HP, canLevelUp: true };

function hero(hp: number): RunState["hero"] {
  return { ...runState().hero, hp };
}

function atFork(wave: number, overrides: Partial<RunState> = {}): RunState {
  return runState({
    phase: "pathMap",
    wave,
    routeOffer: routeOfferAfter(wave),
    ...overrides,
  });
}

function atEvent(
  eventId: EventId,
  overrides: Partial<RunState> = {},
): RunState {
  return runState({
    phase: "event",
    wave: 12,
    hero: hero(MAX_HP),
    eventOffer: {
      eventId,
      optionCount: EVENT_SPECS_BY_ID[eventId].choices.length,
    },
    ...overrides,
  });
}

test("keeps the event and route data valid", () => {
  expect(validateEventSpecs(EVENT_SPECS)).toEqual([]);
  expect(validateRouteSpecs(ROUTE_SPECS)).toEqual([]);
});

describe("forks", () => {
  test("pays the raised Quan Dao gold without counting it as earnings", () => {
    const before = atFork(5);
    const { state } = chooseRoute(before, 0, CONTEXT);

    expect(state.gold - before.gold).toBe(Math.round(0.4 * goldBudget(5)));
    expect(state.goldEarned).toBe(before.goldEarned);
    expect(state.pendingRest).toBe(true);
    expect(state.phase).toBe("rest");
    expect(state.routeChoices.at(-1)?.afterWave).toBe(5);
  });

  test("enhances the lowest slot for free without raising later prices", () => {
    const slotEnhance = {
      weapon: 2,
      robe: 1,
      hat: 1,
      boots: 2,
      charm: 2,
    } as const;
    const before = atFork(10, { slotEnhance, wave: 10 });
    const paidRobe = previewEnhanceSlot(
      { ...before, phase: "forge" },
      "robe",
    ).cost;
    const { state } = chooseRoute(before, 1, CONTEXT);

    expect(state.slotEnhance.robe).toBe(2);
    expect(state.gold).toBe(before.gold);
    expect(state.freeUpgrades.enhance.robe).toBe(1);
    expect(previewEnhanceSlot({ ...state, phase: "forge" }, "robe").cost).toBe(
      paidRobe,
    );
  });

  test("rolls fork gems from the event stream only", () => {
    const before = atFork(25);
    const { state } = chooseRoute(before, 1, CONTEXT);

    expect(state.gems).toHaveLength(1);
    expect(changedStreams(before, state)).toEqual(["event"]);
  });

  test("never repeats an event within a run", () => {
    const early = EVENT_SPECS.filter((spec) => spec.firstWave <= 2);
    const last = early.at(-1)!;
    const state = offerEvent(
      runState({
        wave: 2,
        seenEvents: early.slice(0, -1).map((spec) => spec.id),
      }),
    );

    expect(state.eventOffer?.eventId).toBe(last.id);
    expect(offerEvent({ ...state, eventOffer: null }).phase).toBe("shop");
  });
});

describe("event costs", () => {
  test("caps gold costs late in the run", () => {
    const [clothes, gem] = EVENT_SPECS_BY_ID.thuongNhanHacThi.choices;

    expect(eventCosts(clothes!, 30, CONTEXT).gold).toBe(340);
    expect(eventCosts(gem!, 30, CONTEXT)).toEqual({ gold: 220, hp: 0 });
    expect(eventCosts(clothes!, 30, CONTEXT).hp).toBe(20);
  });

  test("charges every event gold cost to the event sink", () => {
    const paid = EVENT_SPECS.flatMap((spec) =>
      spec.choices.flatMap((choice, optionIndex) =>
        choice.costs.some((cost) => cost.kind === "gold")
          ? [{ id: spec.id, choice, optionIndex }]
          : [],
      ),
    );

    expect(paid.length).toBeGreaterThan(0);
    for (const { id, choice, optionIndex } of paid) {
      const before = atEvent(id);
      const { ok, state } = resolveEvent(before, optionIndex, CONTEXT);
      const { gold } = eventCosts(choice, before.wave, CONTEXT);

      expect(ok).toBe(true);
      expect(state.goldSpentBySink).toEqual({
        ...noGoldSpent(),
        event: gold,
      });
    }
  });

  test("books the master's offering under events, not enhancing", () => {
    const { state } = resolveEvent(atEvent("anSiTruyenCong"), 0, CONTEXT);

    expect(state.goldSpentBySink?.event).toBe(state.goldSpent);
    expect(state.goldSpent).toBeGreaterThan(0);
    expect(state.goldSpentBySink?.enhance).toBe(0);
  });

  test("refuses a choice that would kill the hero", () => {
    const state = atEvent("tanQuyenCamThuat", { hero: hero(70) });

    expect(canResolveEvent(state, 0, CONTEXT)).toMatchObject({
      ok: false,
      reason: "notEnoughHp",
    });
    expect(
      canResolveEvent({ ...state, hero: hero(71) }, 0, CONTEXT).ok,
    ).toBe(true);
  });

  test("refuses unaffordable gold, capped potions and spent rewards", () => {
    const poor = atEvent("suoiLinhDuoc", { gold: 0 });
    const full = atEvent("batQuaiTran", {
      potions: { ...runState().potions, huyetDan: 10 },
    });
    const maxed = atEvent("homDoBiNguyen", {
      slotEnhance: { weapon: 8, robe: 8, hat: 8, boots: 8, charm: 8 },
    });
    const learned = atEvent("anSiTruyenCong", {
      manualIds: MANUAL_SPECS.map((manual) => manual.id),
    });

    expect(canResolveEvent(poor, 1, CONTEXT)).toMatchObject({
      reason: "notEnoughGold",
    });
    expect(canResolveEvent(full, 0, CONTEXT)).toMatchObject({
      reason: "capReached",
    });
    expect(canResolveEvent(maxed, 1, CONTEXT)).toMatchObject({
      reason: "capReached",
    });
    expect(canResolveEvent(learned, 1, CONTEXT)).toMatchObject({
      reason: "noEligibleReward",
    });
  });

  test("declines without paying anything", () => {
    const before = atEvent("khoBauHoangPhe", { wave: 16 });
    const { state } = declineEvent(before);

    expect(state).toMatchObject({
      phase: "shop",
      eventOffer: null,
      gold: before.gold,
      hero: before.hero,
    });
  });
});

describe("event rewards", () => {
  test.each([
    [2, Math.round(0.7 * goldBudget(2))],
    [25, 175],
  ])("caps the escort road gold at wave %i", (wave, paid) => {
    const before = atEvent("hoTongTieuCuc", { wave });
    const { state } = resolveEvent(before, 0, CONTEXT);

    expect(state.gold - before.gold).toBe(paid);
  });

  test("turns the spring water into max HP when already full", () => {
    const full = resolveEvent(atEvent("suoiLinhDuoc"), 0, CONTEXT).state;
    const hurt = resolveEvent(
      atEvent("suoiLinhDuoc", { hero: hero(100) }),
      0,
      CONTEXT,
    ).state;

    expect(full.boons.maxHp).toBe(30);
    expect(hurt.boons.maxHp).toBe(0);
    expect(hurt.hero.hp).toBe(160);
  });

  test("counts a fraction below max HP as full", () => {
    const almost = hero(MAX_HP - 0.4);
    const spring = atEvent("suoiLinhDuoc", { hero: almost });
    const resting = runState({ phase: "rest", hero: almost });

    expect(resolveEvent(spring, 0, CONTEXT).state.boons.maxHp).toBe(30);
    expect(canRest(resting, "recover", CONTEXT)).toMatchObject({
      reason: "fullHp",
    });
  });

  test("keeps an event potion from raising the shop price", () => {
    const before = atEvent("batQuaiTran");
    const price = potionShopInfo(
      { ...before, phase: "shop" },
      "huyetDan",
    ).nextPrice;
    const { state } = resolveEvent(before, 0, CONTEXT);

    expect(state.potions.huyetDan).toBe(1);
    expect(potionShopInfo(state, "huyetDan").nextPrice).toBe(price);
  });

  test.each([
    [15, "uncommon"],
    [16, "rare"],
  ] as const)("grants a wave %i weapon that is %s", (wave, rarity) => {
    const before = atEvent("tyThiCaoNhan", { wave });
    const { state } = resolveEvent(before, 0, CONTEXT);

    expect(state.gear.at(-1)).toMatchObject({ slot: "weapon", rarity });
    expect(state.equipped).toEqual(before.equipped);
    expect(changedStreams(before, state)).toEqual(["event"]);
  });

  test("skips legendary effects that are already worn", () => {
    const worn = DROPPABLE_TEMPLATES.filter(
      (template) => template.legendaryEffectId !== null,
    ).slice(1);
    const gear = worn.map((template, index) =>
      gearItem(index, {
        defId: template.defId,
        slot: template.slot,
        rarity: "legendary",
      }),
    );
    const equipped = Object.fromEntries(
      gear.map((item) => [item.slot, item.instanceId]),
    );
    const before = atEvent("khoBauHoangPhe", {
      wave: 20,
      gear,
      equipped: { ...runState().equipped, ...equipped },
      nextGearInstanceId: gear.length,
    });
    const { state } = resolveEvent(before, 0, CONTEXT);
    const granted = DROPPABLE_TEMPLATES.find(
      (template) => template.defId === state.gear.at(-1)!.defId,
    )!;

    expect(
      equippedLegendaryEffects(before).has(granted.legendaryEffectId!),
    ).toBe(false);
  });

  test("grants a level and leaves the rest pending", () => {
    const before = atEvent("tanQuyenCamThuat", { pendingRest: true });
    const { state } = resolveEvent(before, 0, CONTEXT);

    expect(state).toMatchObject({
      phase: "rest",
      hero: { unspentSkillPoints: before.hero.unspentSkillPoints + 1 },
    });
    expect(state.hero.level).toBe(before.hero.level + 1);
  });

  test("books the teacher's offering as event gold, not enhancement", () => {
    const before = atEvent("anSiTruyenCong", { gold: 500 });
    const { state } = resolveEvent(before, 0, CONTEXT);
    const paid = before.gold - state.gold;

    expect(paid).toBeGreaterThan(0);
    expect(state.goldSpentBySink).toMatchObject({ enhance: 0, event: paid });
    expect(state.goldSpent).toBe(before.goldSpent + paid);
  });

  test("learns a manual from the event stream", () => {
    const before = atEvent("anSiTruyenCong");
    const { state } = resolveEvent(before, 1, CONTEXT);

    expect(state.manualIds).toHaveLength(1);
    expect(changedStreams(before, state)).toEqual(["event"]);
  });
});

describe("rest", () => {
  test("only recovers a hurt hero but always lets them meditate", () => {
    const full = runState({ phase: "rest", hero: hero(MAX_HP) });

    expect(canRest(full, "recover", CONTEXT)).toMatchObject({
      reason: "fullHp",
    });
    expect(takeRest(full, "meditate", CONTEXT).state).toMatchObject({
      phase: "shop",
      pendingRest: false,
      boons: { maxHp: 0, maxHpPct: 0.05 },
    });
  });

  test("recovers a quarter of max HP", () => {
    const hurt = runState({ phase: "rest", hero: hero(100) });

    expect(takeRest(hurt, "recover", CONTEXT).state.hero.hp).toBe(150);
  });
});
