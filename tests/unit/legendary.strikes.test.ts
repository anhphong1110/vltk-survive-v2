import { describe, expect, it } from "vitest";
import { AOE_NARROW_ARMOR_PEN_BONUS } from "../../src/contracts/index.ts";
import { armorMitigation } from "../../src/rules/damage.ts";
import {
  BOOMERANG,
  createGearArena,
  hitsIn,
  seconds,
  STAGGER,
  triggersIn,
  VOLLEY,
} from "./legendary.harness.ts";

describe("canLongVan", () => {
  it("adds two 30% hits to Liên Lôi, then waits 2.5s", () => {
    const arena = createGearArena({
      legendaries: ["canLongVan"],
      actives: ["lienLoi"],
    });
    const { uid } = arena.spawn(100, 0);
    const events = arena.run(seconds(6));
    const triggers = triggersIn(events, "canLongVan");
    const hits = hitsIn(events, uid);
    const [first, ...rest] = hits.filter((hit) => hit.tick === triggers[0]);

    expect(rest.map((hit) => hit.amount)).toEqual([
      expect.closeTo(first!.amount * 0.3),
      expect.closeTo(first!.amount * 0.3),
    ]);
    expect(triggers.length).toBeGreaterThanOrEqual(2);
    for (let index = 1; index < triggers.length; index += 1) {
      const gap = triggers[index]! - triggers[index - 1]!;
      expect(gap).toBeGreaterThanOrEqual(seconds(2.5));
    }
    const extra = hits.filter((hit) => hit.amount < first!.amount * 0.5);
    expect(extra).toHaveLength(triggers.length * 2);
  });

  it("triggers once for a five projectile volley", () => {
    const arena = createGearArena({
      legendaries: ["canLongVan"],
      actives: [VOLLEY],
    });
    arena.spawn(100, 0);
    const events = arena.run(seconds(0.9));
    const hits = hitsIn(events);

    expect(triggersIn(events, "canLongVan")).toHaveLength(1);
    expect(hits.filter((hit) => hit.amount > 5)).toHaveLength(5);
    expect(hits.filter((hit) => hit.amount < 5)).toHaveLength(2);
  });

  it("stays spent for the rest of a cast after the cooldown ends", () => {
    const arena = createGearArena({
      legendaries: ["canLongVan"],
      actives: [STAGGER],
    });
    arena.spawn(100, 0);
    const events = arena.run(seconds(5));

    expect(hitsIn(events)).toHaveLength(7);
    expect(triggersIn(events, "canLongVan")).toHaveLength(1);
  });

  it("ignores skills without the chain or multi-hit tags", () => {
    const arena = createGearArena({
      legendaries: ["canLongVan"],
      actives: ["thienTeTanLoi"],
    });
    arena.spawn(100, 0);
    const events = arena.run(seconds(2));

    expect(hitsIn(events)).toHaveLength(1);
    expect(triggersIn(events, "canLongVan")).toHaveLength(0);
  });
});

const ARMOR = 100;

describe("doanHonDao", () => {
  it.each([
    ["loiTrong", 0],
    ["thienTeTanLoi", AOE_NARROW_ARMOR_PEN_BONUS],
    [VOLLEY, AOE_NARROW_ARMOR_PEN_BONUS],
    [BOOMERANG, AOE_NARROW_ARMOR_PEN_BONUS],
  ] as const)("empowers the cast after a crit for %s", (skillId, basePen) => {
    const arena = createGearArena({
      legendaries: ["doanHonDao"],
      actives: [skillId],
      critChance: 1,
    });
    const { slot, uid } = arena.spawn(50, 0);
    arena.rt.enemies.armor[slot] = ARMOR;
    const opening = arena.run(seconds(0.8));
    expect(triggersIn(opening, "doanHonDao")).toHaveLength(0);
    const plain = hitsIn(opening, uid)[0]!.amount;

    arena.rt.skillBar.active[0]!.cooldownSeconds = 0;
    const charged = arena.run(seconds(0.8));
    expect(triggersIn(charged, "doanHonDao")).toHaveLength(1);
    const pierced =
      armorMitigation(ARMOR, basePen + 0.5) / armorMitigation(ARMOR, basePen);
    expect(hitsIn(charged, uid)[0]!.amount).toBeCloseTo(plain * pierced);
  });

  it("bleeds 60% of the hit over 3s without crits or stacking", () => {
    const arena = createGearArena({
      legendaries: ["doanHonDao"],
      actives: ["thienTeTanLoi"],
      critChance: 1,
    });
    const { slot, uid } = arena.spawn(100, 0);
    const bar = arena.rt.skillBar.active[0]!;
    arena.run(seconds(0.8));
    bar.cooldownSeconds = 0;
    const charged = arena.run(seconds(0.8));
    const hit = hitsIn(charged, uid)[0]!;
    bar.cooldownSeconds = 0;
    const refreshed = arena.run(seconds(0.8));
    arena.rt.enemies.buffer.x[slot] = 2000;
    const tail = arena.run(seconds(4));

    const bleeds = [...charged, ...refreshed, ...tail].flatMap(
      ({ tick, event }) =>
        event.type === "enemyDamaged" &&
        event.amount < hit.amount * 0.5
          ? [{ tick, amount: event.amount, critical: event.critical }]
          : [],
    );
    for (const bleed of bleeds) {
      expect(bleed.critical).toBe(false);
      expect(bleed.amount).toBeCloseTo(hit.amount * 0.1);
    }
    const refreshTick = hitsIn(refreshed, uid).find(
      (entry) => entry.amount > hit.amount * 0.5,
    )!.tick;
    expect(new Set(bleeds.map((bleed) => bleed.tick)).size).toBe(bleeds.length);
    expect(bleeds[1]!.tick - bleeds[0]!.tick).toBe(seconds(0.5));
    expect(bleeds.filter((bleed) => bleed.tick > refreshTick)).toHaveLength(6);
  });

  it("keeps the charge through a cast without a trigger tag", () => {
    const arena = createGearArena({
      legendaries: ["doanHonDao"],
      actives: ["lienLoi"],
      critChance: 1,
    });
    arena.spawn(100, 0);
    const events = arena.run(seconds(4));

    expect(triggersIn(events, "doanHonDao")).toHaveLength(0);
  });
});
