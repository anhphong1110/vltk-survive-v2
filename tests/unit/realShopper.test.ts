import { describe, expect, it } from "vitest";
import type {
  GearInstance,
  PowerProfile,
  RunState,
  ShopOffer,
} from "../../src/contracts/index.ts";
import { createHuyenLoiContent } from "../../src/sim/index.ts";
import { createRealShopper } from "../balance/realShopper.ts";
import { campRun } from "./camp.fixtures.ts";
import { gear, inventoryWith } from "./inventory.fixtures.ts";
import { runState } from "./runState.fixtures.ts";

const CAPPED = {
  slotEnhance: { weapon: 5, robe: 5, hat: 5, boots: 5, charm: 5 },
  potions: { lucDan: 2, tocDan: 2, tamDan: 2, huyetDan: 2, thietDan: 2 },
} as const;

function offer(item: GearInstance, price: number): ShopOffer {
  return { kind: "gear", gear: item, price, sold: false };
}

function visit(
  overrides: Partial<RunState>,
  offers: readonly ShopOffer[],
  wallet: number,
  profile: PowerProfile = "p50",
) {
  const run = campRun(
    runState({
      ...inventoryWith([]),
      ...CAPPED,
      nextGearInstanceId: 100,
      shop: { offers, rerollCount: 0 },
      ...overrides,
    }),
  );
  const shopper = createRealShopper(createHuyenLoiContent(), profile);
  const spent = shopper.visit(run, wallet);
  return { run, spent };
}

describe("balance bot real-gear shopper", () => {
  it("fills an empty slot without spending past its wallet", () => {
    const sword = gear(10, "gear:thietKiem", "kim", "common", []);
    const robe = gear(11, "gear:voBao", "thuy", "common", []);
    const { run, spent } = visit(
      {},
      [offer(sword, 100), offer(robe, 100)],
      150,
    );

    expect(spent).toBe(100);
    expect(run.inventory.equipped.weapon).toBe(10);
    expect(run.inventory.equipped.robe).toBeNull();
  });

  it("upgrades, keeps the gem and sells the replaced item", () => {
    const worn = gear(1, "gear:thietKiem", "kim", "uncommon", ["kim-1"]);
    const better = gear(10, "gear:thietKiem", "kim", "rare", [null, null]);
    const { run, spent } = visit(
      inventoryWith([worn], [], CAPPED),
      [offer(better, 480)],
      540,
    );

    expect(spent).toBe(480 + 60 - 96);
    expect(run.inventory.gear).toEqual([
      { ...better, sockets: ["kim-1", null] },
    ]);
    expect(run.inventory.equipped.weapon).toBe(10);
  });

  it("buys a gem and sockets it into worn gear", () => {
    const worn = gear(1, "gear:thietKiem", "kim", "uncommon", [null]);
    const gem: ShopOffer = {
      kind: "gem",
      gemId: "hoa-1",
      price: 150,
      sold: false,
    };
    const { run } = visit(inventoryWith([worn], [], CAPPED), [gem], 150);

    expect(run.inventory.gems).toEqual([]);
    expect(run.inventory.gear[0]!.sockets).toEqual(["hoa-1"]);
  });

  it("enhances equipped slots in the forge", () => {
    const worn = gear(1, "gear:thietKiem", "kim", "common", []);
    const { run, spent } = visit(
      inventoryWith([worn], [], { potions: CAPPED.potions }),
      [],
      60,
    );

    expect(spent).toBe(60);
    expect(run.inventory.slotEnhance.weapon).toBe(1);
  });

  it("rerolls excess gold once, only for the smarter buyers", () => {
    expect(visit({}, [], 400, "p50").run.shop?.rerollCount).toBe(1);
    expect(visit({}, [], 400, "p25").run.shop?.rerollCount).toBe(0);
  });
});
