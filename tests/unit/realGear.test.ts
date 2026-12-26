import { describe, expect, test } from "vitest";
import { zoneOfWave } from "../../src/contracts/index.ts";
import {
  createHuyenLoiContent,
  createRealGear,
  realGearLoadout,
  Run,
  RUN_BASE_STATS,
} from "../../src/sim/index.ts";
import { campRun, campState } from "./camp.fixtures.ts";
import { fullRing, gear, inventoryWith } from "./inventory.fixtures.ts";
import { SEED } from "./runState.fixtures.ts";

describe("real gear loadout", () => {
  test("is the base loadout with nothing worn", () => {
    const loadout = realGearLoadout(inventoryWith([]), "projectile");
    expect(loadout.stats).toEqual(RUN_BASE_STATS);
    expect(loadout.gear).toMatchObject({
      legendaryEffectIds: [],
      setBonusIds: [],
    });
  });

  test("adds gear, gems, potions and slot enhance to combat", () => {
    const bare = realGearLoadout(inventoryWith([]), undefined);
    const inventory = inventoryWith(fullRing(), [], {
      potions: { lucDan: 2, tocDan: 0, tamDan: 0, huyetDan: 1, thietDan: 0 },
    });
    const worn = realGearLoadout(inventory, undefined);
    const enhanced = realGearLoadout(
      {
        ...inventory,
        slotEnhance: { ...inventory.slotEnhance, robe: 8, charm: 8 },
      },
      undefined,
    );
    expect(worn.stats.damageMultiplier).toBeGreaterThan(
      bare.stats.damageMultiplier,
    );
    expect(worn.stats.maxHp).toBeGreaterThan(bare.stats.maxHp);
    expect(worn.modifiers.ringBonus).not.toEqual(bare.modifiers.ringBonus);
    expect(enhanced.stats.maxHp).toBeGreaterThan(worn.stats.maxHp);
    expect(enhanced.gear?.shieldPct).toBeGreaterThan(0);
    expect(enhanced.gear?.radiusPct).toBeGreaterThan(0);
  });

  test("passes legendary effects through", () => {
    const blade = gear(1, "gear:canLongVan", "kim", "legendary");
    const loadout = realGearLoadout(inventoryWith([blade]), undefined);
    expect(loadout.gear?.legendaryEffectIds).toEqual(["canLongVan"]);
  });

  test("starts the next wave with what was forged in camp", () => {
    const run = campRun(campState({ wave: 11 }));
    expect(zoneOfWave(run.wave)).toBe(2);
    run.startNextWave();
    const before = run.sim.snapshot.hero.maxHp;

    const geared = campRun(campState({ wave: 11 }));
    expect(geared.equipGear(2).ok).toBe(true);
    geared.startNextWave();
    expect(geared.sim.snapshot.hero.maxHp).toBeGreaterThan(before);
  });

  test("keeps the health ratio when max health changes in camp", () => {
    const content = createHuyenLoiContent();
    const run = new Run({
      seed: SEED,
      content,
      loadout: createRealGear(content),
      restore: campState({
        hero: { ...campState().hero, hp: RUN_BASE_STATS.maxHp / 2 },
      }),
    });
    expect(run.equipGear(2).ok).toBe(true);
    const next = run.checkpoint();
    const max = realGearLoadout(run.inventory, "projectile").stats.maxHp;
    expect(next.hero.hp).toBeCloseTo(max / 2);
  });
});
