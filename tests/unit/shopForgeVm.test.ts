import { describe, expect, test } from "vitest";
import type { RunState, ShopOffer } from "../../src/contracts/index.ts";
import { openShop } from "../../src/rules/shop.ts";
import {
  DEFAULT_FORGE_SELECTION,
  forgeVm,
  shopVm,
  type ForgeSelection,
} from "../../src/view-models/shop/shopForgeVm.ts";
import { campState } from "./camp.fixtures.ts";
import { gear } from "./inventory.fixtures.ts";

const BLADE: ShopOffer = {
  kind: "gear",
  gear: gear(9, "gear:canLongVan", "moc", "legendary"),
  price: 850,
  sold: false,
};

function shopWith(overrides: Partial<RunState> = {}) {
  return shopVm(openShop(campState(overrides)));
}

function forge(
  selection: Partial<ForgeSelection>,
  overrides: Partial<RunState> = {},
) {
  return forgeVm(campState({ phase: "forge", ...overrides }), {
    ...DEFAULT_FORGE_SELECTION,
    ...selection,
  });
}

describe("shop view model", () => {
  test("shows legendary gear locked with its reason before stage 10", () => {
    expect(shopWith({ wave: 9 }).cards).toContainEqual(
      expect.objectContaining({ kind: "locked", reason: "Mở từ Ải 10" }),
    );
    const open = shopWith({ wave: 10 }).cards;
    expect(open.some((card) => card.kind === "locked")).toBe(false);
  });

  test("prices every purchase and explains a short purse", () => {
    const vm = shopWith({ gold: 0 });
    const buys = [
      vm.reroll,
      ...vm.cards.flatMap((card) => (card.kind === "locked" ? [] : card.buy)),
      ...vm.pills.map((pill) => pill.buy),
    ];
    for (const { price, blocked } of buys) {
      expect(price).toBeGreaterThan(0);
      expect(blocked).not.toBeNull();
    }
    expect(vm.reroll.blocked).toBe(`Không đủ vàng (thiếu ${vm.reroll.price})`);
  });

  test("refuses a legendary offer before its stage", () => {
    const state = campState({
      wave: 9,
      shop: { rerollCount: 0, offers: [BLADE] },
    });
    expect(shopVm(state).cards[0]).toMatchObject({
      kind: "gear",
      buy: { blocked: "Mở từ Ải 10" },
    });
  });

  test("lists bag gear for resale but not worn gear", () => {
    const { bag } = shopWith();
    expect(bag.map((entry) => entry.item.instanceId)).toEqual([2]);
    expect(bag[0]!.refund).toBeGreaterThan(0);
  });

  test("shows pill before and after and locks at the zone cap", () => {
    const [first] = shopWith().pills;
    expect(first!.after).not.toBe(first!.before);
    expect(first!.bought).toMatch(/^đã mua 0 \/ \d+$/);

    const cap = Number(first!.bought.split("/ ")[1]);
    const potions = { ...campState().potions, [first!.potionId]: cap };
    const [capped] = shopWith({ potions }).pills;
    expect(capped!.buy.blocked).toContain("Đạt trần vùng này");
    expect(capped!.buy.price).toBeGreaterThan(first!.buy.price!);
  });
});

describe("forge view model", () => {
  test("previews each slot step and explains a capped slot", () => {
    const [weapon] = forge({}).enhance;
    expect(weapon).toMatchObject({ level: 0, nextLevel: 1 });
    expect(weapon!.gains.length).toBeGreaterThan(0);

    const slotEnhance = { ...campState().slotEnhance, weapon: 8 as const };
    const [capped] = forge({}, { slotEnhance }).enhance;
    expect(capped).toMatchObject({
      nextLevel: null,
      resonant: true,
      buy: { blocked: "Đã +8 tối đa" },
    });
  });

  test("shows the removal fee and why a socket is locked", () => {
    const { bench } = forge({ tab: "gems" });
    expect(bench!.sockets[0]!.remove?.price).toBe(60);
    const common = forge(
      { tab: "gems", instanceId: 2 },
      { equipped: { ...campState().equipped, robe: 2 } },
    );
    expect(common.bench!.sockets[1]!.locked).not.toBeNull();
  });

  test("previews the ring before a gem is socketed", () => {
    const vm = forge({
      tab: "gems",
      instanceId: 1,
      socket: { kind: "socket", socketIndex: 1, gemId: "moc-1" },
    });
    expect(vm.preview?.slots).toHaveLength(5);
    expect(vm.preview?.resonance).toContain("cộng hưởng +8");
  });

  test("previews the ring and price before an element swap", () => {
    expect(forge({ tab: "temper" }).preview).toBeNull();
    const vm = forge({ tab: "temper", instanceId: 1, element: "moc" });
    expect(vm.temper?.swaps).toMatch(/^Đã đổi hành 0 \/ \d+$/);
    expect(vm.preview?.slots).toHaveLength(5);
    expect(vm.preview?.confirm.price).toBeGreaterThan(0);
  });

  test("offers bag gear on the gem bench", () => {
    const vm = forge({ tab: "gems", instanceId: 2 });
    expect(vm.items.map((item) => item.instanceId)).toEqual([1, 2]);
    expect(vm.item?.instanceId).toBe(2);
    expect(vm.bench).not.toBeNull();
  });

  test("drops a preview chosen for a different item", () => {
    const vm = forge({ tab: "temper", instanceId: 99, element: "moc" });
    expect(vm.item?.instanceId).toBe(1);
    expect(vm.element).toBeNull();
    expect(vm.preview).toBeNull();
  });

  test("offers the old and new line and blocks leaving", () => {
    const vm = forge(
      { tab: "temper" },
      {
        pendingReforge: {
          instanceId: 1,
          offeredStat: { stat: "armor", value: 4 },
        },
      },
    );
    expect(vm.pending?.offered).not.toBe("");
    expect(vm.leaveBlocked).not.toBeNull();
    expect(vm.temper?.reforge.blocked).not.toBeNull();
  });
});
