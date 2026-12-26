import { describe, expect, it } from "vitest";
import type {
  ManualId,
  SkillVariantId,
  SlotEnhance,
} from "../../src/contracts/index.ts";
import { aggregateGearBonuses } from "../../src/data/index.ts";
import {
  createGearArena,
  DASH_SKILL,
  hitsIn,
  seconds,
  VOLLEY,
  type GearLoadout,
} from "./legendary.harness.ts";

type Actives = NonNullable<GearLoadout["actives"]>;

function arenaWith(manuals: ManualId[], actives: Actives) {
  return createGearArena({ manuals, actives });
}

function castAt(
  manuals: ManualId[],
  actives: Actives,
  positions: readonly number[],
  duration = 1,
) {
  const arena = arenaWith(manuals, actives);
  const uids = positions.map((x) => arena.spawn(x, 0).uid);
  const events = arena.run(seconds(duration));
  const hit = new Set(hitsIn(events).map((entry) => entry.uid));
  return { ...arena, events, reached: uids.map((uid) => hit.has(uid)) };
}

function lienLoi(variantId: SkillVariantId | null) {
  return { skillId: "lienLoi", level: 4, variantId } as const;
}

describe("manual skill parameters", () => {
  it("adds chain targets", () => {
    const spots = [40, 80, 120, 160, 200, 240, 280];
    const count = (manuals: ManualId[]) =>
      castAt(manuals, ["lienLoi"], spots, 0.3).reached.filter(Boolean).length;

    expect(count([])).toBe(4);
    expect(count(["manual:lienHoanQuyet"])).toBe(6);
  });

  it("widens a nova radius", () => {
    expect(castAt([], ["loiTrong"], [50, 135]).reached).toEqual([true, false]);
    expect(
      castAt(["manual:chanCoPho"], ["loiTrong"], [50, 135]).reached,
    ).toEqual([true, true]);
  });

  it("extends cone range", () => {
    expect(castAt([], ["lietDiaChan"], [220]).reached).toEqual([false]);
    expect(
      castAt(["manual:phienThienPho"], ["lietDiaChan"], [220]).reached,
    ).toEqual([true]);
  });

  it.each([
    [[], 6],
    [["manual:tranDoLuc"], 8],
  ] as const)("sets the zone duration with %j", (manuals, ticks) => {
    const arena = arenaWith([...manuals], ["tranPhu"]);
    const { uid } = arena.spawn(80, 0);
    const opening = arena.run(seconds(1));
    arena.rt.skillBar.active[0]!.cooldownSeconds = 999;
    const rest = arena.run(seconds(4));

    expect(hitsIn([...opening, ...rest], uid)).toHaveLength(ticks);
  });

  it("adds an orbit blade and keeps the blades longer", () => {
    const bladesAfter = (manuals: ManualId[], wait: number) => {
      const arena = arenaWith(manuals, ["loiKiemTran"]);
      arena.spawn(90, 0);
      arena.run(seconds(0.5));
      arena.rt.skillBar.active[0]!.cooldownSeconds = 999;
      arena.run(seconds(wait));
      return arena.rt.projectiles.count;
    };

    expect(bladesAfter([], 0)).toBe(3);
    expect(bladesAfter(["manual:kiemLuanKinh"], 0)).toBe(4);
    expect(bladesAfter([], 4)).toBe(0);
    expect(bladesAfter(["manual:kiemLuanKinh"], 4)).toBe(4);
  });

  it("adds pierce and exposes extra projectiles to the cast", () => {
    const arena = arenaWith(["manual:tienThuatLuc"], [VOLLEY]);
    arena.spawn(250, 0);
    arena.run(seconds(0.1));

    expect(arena.rt.skillBar.active[0]!.params.projectiles).toBe(1);
    expect(arena.rt.projectiles.count).toBeGreaterThan(0);
    expect(arena.rt.projectiles.pierce[0]).toBe(1);
  });

  it("shortens the cooldown of dash skills", () => {
    const cooldown = (manuals: ManualId[]) => {
      const arena = arenaWith(manuals, [DASH_SKILL]);
      arena.spawn(50, 0);
      arena.run(1);
      return arena.rt.skillBar.active[0]!.cooldownSeconds;
    };

    expect(cooldown([])).toBeCloseTo(1);
    expect(cooldown(["manual:phiYenBo"])).toBeCloseTo(0.85);
  });

  it("follows the tags of the chosen variant across hero updates", () => {
    const arena = arenaWith(["manual:thienDiaTran"], [lienLoi(null)]);
    const slot = () => arena.rt.skillBar.active[0]!;
    expect(slot().params.radiusPct).toBe(0);

    arena.sim.updateHero(
      {
        sectId: "huyenLoi",
        level: 4,
        activeSkills: [lienLoi("lienLoi-a")],
        buffSkills: [],
      },
      arena.rt.stats,
    );

    expect(slot().params.radiusPct).toBeCloseTo(0.12);
  });
});

const MAXED: SlotEnhance = {
  weapon: 0,
  robe: 8,
  hat: 0,
  boots: 8,
  charm: 8,
};

function resolved(manualIds: ManualId[] = []) {
  const gear = aggregateGearBonuses({
    equipped: [],
    slotEnhance: MAXED,
    manualIds,
    relicId: null,
  });
  return {
    runModifiers: gear.runModifiers,
    shieldPct: gear.resonance.shieldPct,
    radiusPct: gear.resonance.radiusPct,
  };
}

describe("+8 resonance in combat", () => {
  it("adds 15% to every shield from the robe", () => {
    const shield = (loadout: GearLoadout) =>
      createGearArena({ relic: "relic:chuongNgocNut", ...loadout }).rt.snapshot
        .hero.shield;

    expect(shield({})).toBeCloseTo(350);
    expect(shield({ resolved: resolved() })).toBeCloseTo(350 * 1.15);
  });

  it("adds 10% radius from the charm", () => {
    const reached = (loadout: GearLoadout) => {
      const arena = createGearArena({ actives: ["loiTrong"], ...loadout });
      const { uid } = arena.spawn(130, 0);
      arena.spawn(50, 0);
      return hitsIn(arena.run(seconds(1)), uid).length > 0;
    };

    expect(reached({})).toBe(false);
    expect(reached({ resolved: resolved() })).toBe(true);
  });

  it("shortens buff cooldowns from the charm", () => {
    const arena = createGearArena({
      buffs: ["danLoiQuyNguyen"],
      resolved: resolved(),
    });
    const buff = arena.rt.skillBar.buffs[0]!;
    arena.run(1, { buffSlot0: true });

    expect(buff.cooldownSeconds).toBeCloseTo(
      buff.definition.cooldownSeconds * 0.88,
    );
  });

  it.each([
    ["the manual alone", { manuals: ["manual:phiYenBo"] }, 0.85],
    ["the boots", { resolved: resolved() }, 0.85],
    [
      "boots and manual once each",
      {
        manuals: ["manual:phiYenBo"],
        resolved: resolved(["manual:phiYenBo"]),
      },
      0.7,
    ],
  ] as const)("shortens the dash with %s", (_label, loadout, share) => {
    const arena = createGearArena(loadout);
    arena.run(1, { dash: true, moveX: 1 });

    expect(arena.rt.heroMotion.dashCooldownSeconds).toBeCloseTo(
      arena.rt.stats.dashCooldownSeconds * share,
    );
  });
});
