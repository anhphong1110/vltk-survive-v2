import { afterEach, describe, expect, test, vi } from "vitest";
import { STATS } from "../../src/contracts/stats.ts";
import { aggregateGearBonuses } from "../../src/data/gear/aggregate.ts";
import { enhanceBonusPct } from "../../src/rules/economy.ts";
import {
  canEquipGear,
  canUnequipGear,
  equipGear,
} from "../../src/rules/equip.ts";
import {
  createHuyenLoiContent,
  createSimulatedGear,
  Run,
} from "../../src/sim/index.ts";
import { HoldPress, isCloseSwipe } from "../../src/ui/components/gestures.ts";
import { rarityVm } from "../../src/view-models/gearLabels.ts";
import { inventoryVm } from "../../src/view-models/inventoryVm.ts";
import { itemDetail } from "../../src/view-models/itemVm.ts";
import { resultVm } from "../../src/view-models/resultVm.ts";
import {
  statSources,
  statsVm,
  sumStats,
} from "../../src/view-models/statsVm.ts";
import { swapPreview } from "../../src/view-models/swapVm.ts";
import { GearToasts } from "../../src/view-models/toastVm.ts";
import { fullRing, gear, inventoryWith } from "./inventory.fixtures.ts";
import { runState } from "./runState.fixtures.ts";

function createRun(): Run {
  const content = createHuyenLoiContent();
  const loadout = createSimulatedGear(content);
  return new Run({ seed: 3, content, loadout });
}

const { hero } = createRun();
const NO_ENHANCE = inventoryWith([]).slotEnhance;
const NO_POTIONS = inventoryWith([]).potions;

describe("rarity metadata", () => {
  test("gives every tier its own colour, shape and Vietnamese tag", () => {
    const tiers = (["common", "uncommon", "rare", "legendary"] as const).map(
      rarityVm,
    );
    expect(tiers.map((tier) => tier.tag)).toEqual([
      "[THƯỜNG]",
      "[QUÝ]",
      "[HIẾM]",
      "[TRUYỀN THUYẾT]",
    ]);
    expect(new Set(tiers.map((tier) => tier.shape)).size).toBe(4);
    expect(tiers.map(({ frame, inner }) => [frame, inner])).toEqual([
      ["#B7C4CC", null],
      ["#4F8DFF", null],
      ["#FFD05B", null],
      ["#FFD05B", "#E5484D"],
    ]);
  });

  test("keeps the rarity frame independent of the item element", () => {
    const items = [
      gear(1, "gear:thietKiem", "hoa", "rare"),
      gear(2, "gear:thietKiem", "thuy", "rare"),
    ];
    const context = {
      inventory: inventoryWith([], items),
      hero,
      wave: 1,
    };
    const [fire, water] = items.map((item) => itemDetail(item, context));
    expect(fire!.rarity).toEqual(water!.rarity);
    expect(fire!.element.id).not.toBe(water!.element.id);
  });
});

describe("total stats", () => {
  const inventory = inventoryWith(
    [
      gear(1, "gear:thienLoiChuy", "kim", "uncommon", ["kim-1"]),
      gear(2, "gear:thienLoiQuan", "moc", "uncommon"),
      gear(3, "gear:huyetTamY", "thuy", "legendary"),
    ],
    [],
    {
      slotEnhance: { ...NO_ENHANCE, weapon: 8 },
      potions: { ...NO_POTIONS, lucDan: 2 },
    },
  );
  const sources = statSources(inventory);
  const bySource = Object.fromEntries(
    sources.map((source) => [source.id, source]),
  );

  test("splits totals by source", () => {
    expect(sources.map((source) => source.label)).toEqual([
      "Gốc",
      "Trang bị",
      "Cường hóa",
      "Ngọc",
      "Bộ",
      "Vòng & Cộng hưởng",
      "Đan Dược",
      "Truyền Thuyết",
    ]);
    const totalsOf = (id: string) => sumStats(bySource[id]!.lines);
    expect(totalsOf("base")).toMatchObject({ maxHp: 120, armor: 2 });
    expect(totalsOf("gear").damagePct).toBeCloseTo(0.2875);
    expect(totalsOf("gear").maxHp).toBeCloseTo(66.5);
    expect(totalsOf("enhance").damagePct).toBeCloseTo(
      0.25 * enhanceBonusPct(8),
    );
    expect(totalsOf("gems").critChance).toBeCloseTo(0.03);
    expect(totalsOf("ring")).toMatchObject({ maxHp: 30, critChance: 0.04 });
    expect(totalsOf("potions").damagePct).toBeCloseTo(0.1);
    expect(bySource.set!.notes[0]).toContain("Thiên Lôi 2 món");
    expect(bySource.ring!.notes).toEqual([
      "Cộng hưởng Vũ khí: +15% sát thương tag chính",
    ]);
    expect(bySource.potions!.notes).toEqual(["Lực Đan ×2"]);
    expect(bySource.legendary!.notes[0]).toContain("Huyết Tằm Y");
  });

  test("counts set stat bonuses and names the ring bonus", () => {
    const set = statSources(
      inventoryWith([
        gear(1, "gear:huyenVuGiap", "thuy", "uncommon"),
        gear(2, "gear:huyenVuKhoi", "moc", "uncommon"),
      ]),
    ).find((source) => source.id === "set")!;
    expect(sumStats(set.lines)).toMatchObject({ maxHp: 40, armor: 6 });
    const ring = statSources(inventoryWith(fullRing())).find(
      (source) => source.id === "ring",
    )!;
    expect(ring.notes[0]).toMatch(/^Viên Mãn: \+.+% sát thương$/);
  });

  test("formats the totals and rows shown in the panel", () => {
    const vm = statsVm(inventory);
    expect(vm.totals).toHaveLength(STATS.length);
    expect(vm.sources[0]!.rows).toContainEqual({
      label: "Máu tối đa",
      value: "+120",
    });
    expect(vm.sources.find(({ id }) => id === "gems")!.rows).toEqual([
      { label: "Tỷ lệ chí mạng", value: "+3%" },
    ]);
    expect(vm.totals[0]).toEqual({ label: "Máu tối đa", value: "216.5" });
  });

  test("matches the gear aggregation rules", () => {
    const { stats } = aggregateGearBonuses({
      equipped: inventory.gear,
      slotEnhance: inventory.slotEnhance,
      manualIds: [],
      relicId: null,
    });
    const fromGear = sumStats(
      sources
        .filter(({ id }) => id !== "base" && id !== "potions")
        .flatMap((source) => source.lines),
    );
    for (const stat of STATS) {
      expect(fromGear[stat], stat).toBeCloseTo(stats[stat]);
    }
  });
});

describe("swap preview", () => {
  test("keeps the slot enhance level and warns about lost bonuses", () => {
    const next = gear(9, "gear:thietKiem", "moc");
    const inventory = inventoryWith(
      [gear(1, "gear:canLongVan", "kim", "legendary")],
      [next],
      { slotEnhance: { ...NO_ENHANCE, weapon: 3 } },
    );
    const preview = swapPreview(inventory, "weapon", next);
    expect(preview.kept).toContain("+3 thuộc ô, được giữ");
    expect(preview.warnings).toContain(
      "Mất hiệu ứng Truyền Thuyết Cán Long Văn",
    );
  });

  test("warns about a duplicate legendary effect", () => {
    const copy = gear(2, "gear:canLongVan", "moc", "legendary");
    const inventory = inventoryWith(
      [gear(1, "gear:canLongVan", "kim", "legendary")],
      [copy],
    );
    expect(swapPreview(inventory, "weapon", copy).warnings).toEqual([
      "Trùng hiệu ứng Cán Long Văn: chỉ một bản có tác dụng",
    ]);
  });

  test("warns about a lost set milestone", () => {
    const next = gear(9, "gear:thietKiem", "kim");
    const inventory = inventoryWith(
      [
        gear(1, "gear:thienLoiChuy", "kim", "uncommon"),
        gear(2, "gear:thienLoiQuan", "moc", "uncommon"),
      ],
      [next],
    );
    expect(swapPreview(inventory, "weapon", next).warnings).toContain(
      "Mất mốc bộ Thiên Lôi 2 món",
    );
  });

  test("warns about broken ring edges and keeps +8 resonance", () => {
    const next = gear(9, "gear:thietKiem", "moc");
    const inventory = inventoryWith(fullRing(), [next], {
      slotEnhance: { ...NO_ENHANCE, weapon: 8 },
    });
    const preview = swapPreview(inventory, "weapon", next);
    expect(preview.warnings).toContain("Đứt cạnh tương sinh Vũ khí → Áo");
    expect(preview.warnings).toContain("Mất cộng hưởng vòng Viên Mãn");
    expect(preview.kept).toContain("Cộng hưởng +8 giữ theo ô");
  });

  test("builds ring slots, edges and the bag, locked outside intermission", () => {
    const inventory = inventoryWith(fullRing(), [
      gear(9, "gear:trucThuong", "kim"),
    ]);
    const source = { inventory, hero, wave: 1 };
    const shop = inventoryVm({ ...source, phase: "shop" });
    expect(shop.lockReason).toBeNull();
    expect(inventoryVm({ ...source, phase: "forge" }).lockReason).toBeNull();
    expect(shop.slots).toHaveLength(5);
    expect(shop.edges.every((edge) => edge.state === "open")).toBe(true);
    expect(shop.bag.map((entry) => entry.item.instanceId)).toEqual([9]);
    expect(shop.bag[0]!.equipBlocked).toBeNull();
    const combat = inventoryVm({ ...source, phase: "combat" });
    expect(combat.lockReason).not.toBeNull();
    expect(combat.bag[0]!.equipBlocked).toBe(combat.lockReason);
  });
});

describe("equip rules", () => {
  const worn = gear(1, "gear:canLongVan", "kim", "legendary");
  const spare = gear(2, "gear:thietKiem", "moc");
  const { equipped } = inventoryWith([worn]);
  const state = runState({
    gear: [worn, spare],
    equipped,
    slotEnhance: { ...NO_ENHANCE, weapon: 8 },
  });

  test("swaps in the intermission and leaves the slot enhance", () => {
    const result = equipGear(state, 2);
    expect(result.ok).toBe(true);
    expect(result.state.equipped.weapon).toBe(2);
    expect(result.state.slotEnhance).toEqual(state.slotEnhance);
  });

  test("refuses combat, worn or unknown gear and empty slots", () => {
    const refused = (reason: string) => ({ ok: false, reason });
    expect(canEquipGear({ ...state, phase: "combat" }, 2)).toEqual(
      refused("wrongPhase"),
    );
    expect(canEquipGear(state, 1)).toEqual(refused("invalidTarget"));
    expect(canEquipGear(state, 7)).toEqual(refused("invalidTarget"));
    expect(canUnequipGear(state, "hat")).toEqual(refused("invalidTarget"));
  });

  test("refuses a second copy of a legendary effect in another slot", () => {
    const copy = { ...worn, instanceId: 3, slot: "charm" as const };
    expect(canEquipGear({ ...state, gear: [worn, copy] }, 3)).toEqual({
      ok: false,
      reason: "legendaryAlreadyEquipped",
    });
  });
});

describe("gear toasts and results", () => {
  test("queues gains in order and dismisses only the one on screen", () => {
    const toasts = new GearToasts();
    const owner = { inventory: inventoryWith([]) };
    toasts.observe(owner);
    owner.inventory = inventoryWith(
      [],
      [
        gear(0, "gear:voBao", "kim"),
        gear(1, "gear:canLongVan", "hoa", "legendary"),
      ],
    );
    toasts.observe(owner);
    expect(toasts.current?.rarity.id).toBe("common");
    toasts.dismiss(1);
    expect(toasts.current?.text).toBe("Nhận [THƯỜNG] Võ Bào");
    toasts.dismiss(0);
    expect(toasts.current?.text).toBe("Nhận [TRUYỀN THUYẾT] Cán Long Văn");
    expect(toasts.observe(owner)).toBe(false);
  });

  test("announces only gear gained during the watched run", () => {
    const toasts = new GearToasts();
    const owner = {
      inventory: inventoryWith([], [gear(0, "gear:voBao", "kim")]),
    };
    expect(toasts.observe(owner)).toBe(false);
    owner.inventory = inventoryWith(
      [],
      [...owner.inventory.gear, gear(1, "gear:thietKiem", "hoa", "rare")],
    );
    expect(toasts.observe(owner)).toBe(true);
    expect(toasts.current?.text).toBe("Nhận [HIẾM] Thiết Kiếm");
    toasts.dismiss(toasts.current!.id);
    expect(toasts.current).toBeNull();
    expect(toasts.observe({ inventory: owner.inventory })).toBe(false);
    expect(toasts.current).toBeNull();
  });

  test("lists equipped gear before the rest on results", () => {
    const run = createRun();
    run.inventory = inventoryWith(
      [gear(2, "gear:thietKiem", "kim", "rare")],
      [gear(1, "gear:voBao", "moc")],
    );
    expect(
      resultVm(run).gear.map(({ rarity, equipped }) => [rarity.id, equipped]),
    ).toEqual([
      ["rare", true],
      ["common", false],
    ]);
  });
});

describe("tooltip gestures", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  test("opens after a 350ms hold and cancels on drag", () => {
    vi.useFakeTimers();
    const open = vi.fn();
    const press = new HoldPress(open);
    press.down(0, 0);
    press.move(11, 0);
    vi.advanceTimersByTime(400);
    expect(open).not.toHaveBeenCalled();
    press.down(0, 0);
    press.move(8, 0);
    vi.advanceTimersByTime(349);
    expect(open).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(open).toHaveBeenCalledOnce();
    expect(press.consumeClick()).toBe(true);
    expect(press.consumeClick()).toBe(false);
  });

  test("closes on a swipe down or sideways past 56px", () => {
    expect(isCloseSwipe(0, 57)).toBe(true);
    expect(isCloseSwipe(-57, 0)).toBe(true);
    expect(isCloseSwipe(0, -80)).toBe(false);
    expect(isCloseSwipe(40, 40)).toBe(false);
  });
});
