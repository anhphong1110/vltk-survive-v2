import { describe, expect, it } from "vitest";
import {
  AOE_NARROW_ARMOR_PEN_BONUS,
  LEGENDARY_EFFECTS,
  type ActiveSkillId,
  type LegendaryEffectId,
  type SkillVariantId,
} from "../../src/contracts/index.ts";
import { armorMitigation } from "../../src/rules/damage.ts";
import {
  BOSS,
  createGearArena,
  hitsIn,
  seconds,
  triggersIn,
  type GearLoadout,
  type TickEvent,
} from "./legendary.harness.ts";

type Arena = ReturnType<typeof createGearArena>;
type Form = readonly [ActiveSkillId, SkillVariantId | null];

const covered = new Set<LegendaryEffectId>();

function lietHoa(
  legendary: LegendaryEffectId,
  forms: readonly Form[],
  extra: GearLoadout = {},
) {
  covered.add(legendary);
  const arena = createGearArena({
    school: "lietHoa",
    legendaries: [legendary],
    actives: forms.map(([skillId, variantId]) => ({
      skillId,
      level: variantId === null ? 1 : 4,
      variantId,
    })),
    ...extra,
  });
  expect(arena.rt.heroElement).toBe("hoa");
  return arena;
}

function hold(arena: Arena) {
  for (const slot of arena.rt.skillBar.active) slot.cooldownSeconds = 999;
}

function release(arena: Arena, index = 0) {
  arena.rt.skillBar.active[index]!.cooldownSeconds = 0;
}

function castOnce(arena: Arena, duration: number, index = 0): TickEvent[] {
  hold(arena);
  release(arena, index);
  const first = arena.run(1);
  hold(arena);
  return [...first, ...arena.run(seconds(duration))];
}

function clearCanLongCooldown(arena: Arena) {
  const legendary = arena.rt.legendary as unknown as {
    hits: { canLongCooldown: number };
  };
  legendary.hits.canLongCooldown = 0;
}

function castWithoutCooldown(arena: Arena): TickEvent[] {
  const events = castOnce(arena, 0);
  for (let tick = 0; tick < seconds(4); tick += 1) {
    clearCanLongCooldown(arena);
    events.push(...arena.run(1));
  }
  return events;
}

describe("canLongVan on Liệt Hỏa", () => {
  it("triggers once across all five arrows even with no cooldown", () => {
    const arena = lietHoa("canLongVan", [
      ["hoaTienLienChau", "hoaTienLienChau-b"],
    ]);
    const { uid } = arena.spawn(60, 0);
    const events = castWithoutCooldown(arena);
    const amounts = hitsIn(events, uid).map((hit) => hit.amount);

    expect(triggersIn(events, "canLongVan")).toHaveLength(1);
    expect(amounts.filter((amount) => amount > 10)).toHaveLength(5);
    expect(amounts.filter((amount) => amount < 10)).toEqual([
      expect.closeTo(16.72 * 0.3),
      expect.closeTo(16.72 * 0.3),
    ]);
  });

  it.each([
    ["hoaTienLienChau", null],
    ["hoaTienLienChau", "hoaTienLienChau-a"],
    ["phiDaoHoiToan", "phiDaoHoiToan-b"],
    ["viemBocTram", null],
    ["viemBocTram", "viemBocTram-a"],
    ["viemBocTram", "viemBocTram-b"],
    ["hoaVuManThien", "hoaVuManThien-b"],
    ["xichViemXung", "xichViemXung-b"],
  ] as const)("triggers once per cast of %s %s", (skillId, variantId) => {
    const arena = lietHoa("canLongVan", [[skillId, variantId]]);
    arena.spawn(100, 0);
    arena.spawn(140, 0);

    expect(triggersIn(castWithoutCooldown(arena), "canLongVan")).toHaveLength(1);
  });

  it.each([
    ["phiDaoHoiToan", null],
    ["xichViemXung", null],
    ["phuongHoangNietBan", null],
    ["hoaVuManThien", null],
  ] as const)("ignores %s without multi-hit", (skillId, variantId) => {
    const arena = lietHoa("canLongVan", [[skillId, variantId]]);
    arena.spawn(100, 0);

    expect(triggersIn(castWithoutCooldown(arena), "canLongVan")).toHaveLength(0);
  });

  it("waits 2.5s between casts", () => {
    const arena = lietHoa("canLongVan", [
      ["hoaTienLienChau", "hoaTienLienChau-b"],
    ]);
    arena.spawn(100, 0);
    const triggers = triggersIn(arena.run(seconds(10)), "canLongVan");

    expect(triggers.length).toBeGreaterThanOrEqual(3);
    for (let index = 1; index < triggers.length; index += 1) {
      const gap = triggers[index]! - triggers[index - 1]!;
      expect(gap).toBeGreaterThanOrEqual(seconds(2.5));
    }
  });
});

const ARMOR = 100;

describe("doanHonDao on Liệt Hỏa", () => {
  it.each([
    ["hoaTienLienChau", 0],
    ["phiDaoHoiToan", 0],
    ["viemBocTram", AOE_NARROW_ARMOR_PEN_BONUS],
    ["phuongHoangNietBan", AOE_NARROW_ARMOR_PEN_BONUS],
  ] as const)(
    "pierces armor and bleeds on the %s after a crit",
    (skillId, base) => {
      const arena = lietHoa("doanHonDao", [[skillId, null]], { critChance: 1 });
      const { slot, uid } = arena.spawn(60, 0);
      arena.rt.enemies.armor[slot] = ARMOR;
      const opening = castOnce(arena, 2);
      const plain = hitsIn(opening, uid)[0]!.amount;
      const charged = castOnce(arena, 2);

      expect(triggersIn(opening, "doanHonDao")).toHaveLength(0);
      expect(triggersIn(charged, "doanHonDao")).toHaveLength(1);
      expect(hitsIn(charged, uid)[0]!.amount).toBeCloseTo(
        (plain * armorMitigation(ARMOR, base + 0.5)) /
          armorMitigation(ARMOR, base),
      );
      expect(
        charged.some(
          ({ event }) => event.type === "enemyDamaged" && !event.critical,
        ),
      ).toBe(true);
    },
  );
});

describe("giapVayDong on Liệt Hỏa", () => {
  it("answers a broken Phần Thân shield with a 150% nova", () => {
    const arena = lietHoa("giapVayDong", [["phuongHoangNietBan", null]], {
      buffs: ["phanThanQuyet"],
    });
    hold(arena);
    const { slot, uid } = arena.spawn(90, 0);
    arena.run(1, { buffSlot0: true });
    arena.rt.damageHero(300, slot);
    const events = arena.run(1);

    expect(triggersIn(events, "giapVayDong")).toHaveLength(1);
    expect(hitsIn(events, uid).map((hit) => hit.amount)).toEqual([
      expect.closeTo(215 * 1.5),
    ]);
  });
});

describe("huyetTamY on Liệt Hỏa", () => {
  it("heals the Nhiên Huyết burn first, then shields the excess", () => {
    const arena = lietHoa("huyetTamY", [["phuongHoangNietBan", null]], {
      buffs: ["nhienHuyetCong"],
      lifeSteal: 20,
    });
    hold(arena);
    arena.spawn(150, 0);
    arena.run(1, { buffSlot0: true });
    expect(arena.rt.snapshot.hero.hp).toBeCloseTo(960);
    castOnce(arena, 1.5);

    expect(arena.rt.snapshot.hero.hp).toBe(1000);
    expect(arena.rt.bloodShield).toBeCloseTo(300);
  });
});

describe("muLongHac on Liệt Hỏa", () => {
  it.each([null, "xichViemXung-a", "xichViemXung-b"] as const)(
    "arms the next arrows after %s",
    (variantId) => {
      const arena = lietHoa("muLongHac", [
        ["xichViemXung", variantId],
        ["hoaTienLienChau", null],
      ]);
      hold(arena);
      const opener = arena.spawn(80, 0);
      castOnce(arena, 3);
      arena.rt.enemies.buffer.x[opener.slot] = -80;
      const boss = arena.spawn(500, 0, BOSS);
      const events = castOnce(arena, 1.5, 1);

      expect(triggersIn(events, "muLongHac")).toHaveLength(1);
      expect(hitsIn(events, boss.uid)).not.toHaveLength(0);
    },
  );
});

describe("voAnhQuan on Liệt Hỏa", () => {
  it.each([
    ["viemBocTram", null, 13.8],
    ["hoaVuManThien", null, 54],
    ["xichViemXung", "xichViemXung-a", 72.24],
    ["phuongHoangNietBan", null, 129],
  ] as const)(
    "adds one extra blast to %s after standing still",
    (skillId, variantId, blast) => {
      const arena = lietHoa("voAnhQuan", [[skillId, variantId]]);
      hold(arena);
      const { uid } = arena.spawn(100, 0);
      arena.run(seconds(1.3));
      const events = castOnce(arena, 4);
      const extra = hitsIn(events, uid).filter(
        (hit) => Math.abs(hit.amount - blast) < 0.01,
      );

      expect(triggersIn(events, "voAnhQuan")).toHaveLength(1);
      expect(extra).toHaveLength(1);
    },
  );
});

describe("ungCuoiGio on Liệt Hỏa", () => {
  const castAfterDash = (legendaries: LegendaryEffectId[]) => {
    const arena = lietHoa("ungCuoiGio", [["phuongHoangNietBan", null]], {
      legendaries,
    });
    hold(arena);
    const { slot, uid } = arena.spawn(150, 0);
    arena.run(1);
    const request = arena.rt.projectileRequest;
    request.x = arena.rt.snapshot.hero.x + 60;
    request.z = 0;
    request.directionRadians = Math.PI;
    request.speed = 300;
    request.radius = 8;
    request.lifeSeconds = 2;
    request.damage = 10;
    request.splashRadius = 0;
    request.pierce = 0;
    arena.rt.spawnHostileProjectile(slot);
    const dash = [
      ...arena.run(1, { dash: true, moveX: 1 }),
      ...arena.run(seconds(0.3)),
    ];
    release(arena);
    const start = arena.rt.snapshot.tick;
    const first = arena.run(1);
    const { cooldownSeconds } = arena.rt.skillBar.active[0]!;
    hold(arena);
    const cast = [...first, ...arena.run(seconds(1))];
    const delay = hitsIn(cast, uid)[0]!.tick - start;
    return { dash, cooldownSeconds, delay };
  };

  it("casts a Liệt Hỏa skill faster after dashing through an arrow", () => {
    const control = castAfterDash([]);
    const hasted = castAfterDash(["ungCuoiGio"]);

    expect(triggersIn(hasted.dash, "ungCuoiGio")).toHaveLength(1);
    expect(hasted.cooldownSeconds).toBeCloseTo(control.cooldownSeconds / 1.3);
    expect(hasted.delay).toBeLessThan(control.delay);
  });
});

describe("hanBangLy on Liệt Hỏa", () => {
  it("bursts an enemy an arrow kills on the frost trail", () => {
    const arena = lietHoa("hanBangLy", [["hoaTienLienChau", null]]);
    hold(arena);
    arena.run(seconds(1), { moveX: 1 });
    const x = arena.rt.snapshot.hero.x - 100;
    const victim = arena.spawn(x, 0);
    arena.rt.enemies.hp[victim.slot] = 5;
    const neighbor = arena.spawn(x, -70);
    const events = castOnce(arena, 1);

    expect(triggersIn(events, "hanBangLy")).toHaveLength(1);
    expect(hitsIn(events, neighbor.uid).map((hit) => hit.amount)).toEqual([
      expect.closeTo(4.9),
    ]);
  });
});

describe("ngocBoiSongNgu on Liệt Hỏa", () => {
  it.each([
    "hoaTienLienChau",
    "phiDaoHoiToan",
    "viemBocTram",
    "hoaVuManThien",
    "xichViemXung",
    "phuongHoangNietBan",
  ] as const)("echoes %s when a buff starts", (skillId) => {
    const arena = lietHoa("ngocBoiSongNgu", [[skillId, null]], {
      buffs: ["phanThanQuyet"],
    });
    hold(arena);
    const { x, z } = arena.rt.snapshot.hero;
    const { uid } = arena.spawn(100, 0);
    const events = [
      ...arena.run(1, { buffSlot0: true }),
      ...arena.run(seconds(4)),
    ];

    expect(triggersIn(events, "ngocBoiSongNgu")).toHaveLength(1);
    expect(hitsIn(events, uid)).not.toHaveLength(0);
    expect([arena.rt.snapshot.hero.x, arena.rt.snapshot.hero.z]).toEqual([
      x,
      z,
    ]);
    expect(arena.rt.projectiles.count).toBe(0);
  });
});

describe("amDuongBoi on Liệt Hỏa", () => {
  it("adds 30% when arrows give way to a slash", () => {
    const second = (legendaries: LegendaryEffectId[]) => {
      const arena = lietHoa(
        "amDuongBoi",
        [
          ["hoaTienLienChau", null],
          ["viemBocTram", null],
        ],
        { legendaries },
      );
      hold(arena);
      arena.spawn(60, 0);
      castOnce(arena, 1);
      return castOnce(arena, 1, 1);
    };
    const control = hitsIn(second([]))[0]!.amount;
    const equipped = second(["amDuongBoi"]);

    expect(triggersIn(equipped, "amDuongBoi")).toHaveLength(1);
    expect(hitsIn(equipped)[0]!.amount).toBeCloseTo(control * 1.3);
  });
});

describe("Liệt Hỏa legendary coverage", () => {
  it("exercised all ten legendaries", () => {
    expect([...covered].sort()).toEqual([...LEGENDARY_EFFECTS].sort());
  });
});
