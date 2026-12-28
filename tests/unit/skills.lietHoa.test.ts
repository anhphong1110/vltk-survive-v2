import { describe, expect, it } from "vitest";
import type {
  ActiveSkillId,
  SkillLevel,
  SkillVariantId,
} from "../../src/contracts/index.ts";
import {
  LIET_HOA_SKILL_SPECS,
  skillDamageAtLevel,
  validateSkillSpecs,
} from "../../src/data/index.ts";
import {
  createGearArena,
  hitsIn,
  seconds,
  type GearLoadout,
  type TickEvent,
} from "./legendary.harness.ts";

type Arena = ReturnType<typeof createGearArena>;

function arenaFor(
  skillId: ActiveSkillId,
  variantId: SkillVariantId | null = null,
  extra: GearLoadout = {},
  level: SkillLevel = variantId === null ? 1 : 4,
) {
  return createGearArena({
    school: "lietHoa",
    actives: [{ skillId, level, variantId }],
    ...extra,
  });
}

function castOnce(arena: Arena, duration: number): TickEvent[] {
  const first = arena.run(1);
  arena.rt.skillBar.active[0]!.cooldownSeconds = 999;
  return [...first, ...arena.run(seconds(duration))];
}

function amounts(events: readonly TickEvent[], uid?: number): number[] {
  return hitsIn(events, uid).map((hit) => hit.amount);
}

function repeated(count: number, amount: number) {
  return Array.from({ length: count }, () => expect.closeTo(amount, 2));
}

describe("Liệt Hỏa data", () => {
  it("passes the schema with six actives, two buffs and twelve variants", () => {
    expect(validateSkillSpecs(LIET_HOA_SKILL_SPECS)).toEqual([]);
    const actives = LIET_HOA_SKILL_SPECS.filter(
      (spec) => spec.kind === "active",
    );
    expect(actives).toHaveLength(6);
    expect(LIET_HOA_SKILL_SPECS).toHaveLength(8);
    expect(actives.flatMap((spec) => spec.variants)).toHaveLength(12);
  });

  it.each([
    ["phuongHoangNietBan-a", 81],
    ["phuongHoangNietBan-b", 105],
  ] as const)("keeps %s at about %f DPS at level 6", (variantId, dps) => {
    const spec = LIET_HOA_SKILL_SPECS.find(
      (entry) => entry.id === "phuongHoangNietBan",
    )!;
    if (spec.kind !== "active") throw new Error("Expected an active skill");
    const variant = spec.variants.find((entry) => entry.id === variantId)!;
    const fire = variant.effects.find((effect) => effect.kind === "groundFire");
    const burnt =
      fire?.kind === "groundFire"
        ? (fire.tickDamage[2] * fire.seconds) / fire.tickSeconds
        : 0;
    const hit = skillDamageAtLevel(spec, 6) * variant.damageMultiplier;

    expect((hit + burnt) / spec.cooldownSeconds).toBeCloseTo(dps, 0);
  });
});

describe("hoaTienLienChau", () => {
  it.each([
    [null, 3, 9.8],
    ["hoaTienLienChau-a", 3, 17.6],
    ["hoaTienLienChau-b", 5, 16.72],
  ] as const)("fires %s as %i arrows", (variantId, count, damage) => {
    const arena = arenaFor("hoaTienLienChau", variantId);
    const { uid } = arena.spawn(60, 0);

    expect(amounts(castOnce(arena, 1.5), uid)).toEqual(repeated(count, damage));
  });

  it("pierces a line with Xuyên Vân Tiễn", () => {
    const arena = arenaFor("hoaTienLienChau", "hoaTienLienChau-a");
    const front = arena.spawn(80, 0);
    const back = arena.spawn(200, 0);
    const events = castOnce(arena, 1.5);

    expect(hitsIn(events, front.uid).length).toBeGreaterThan(0);
    expect(hitsIn(events, back.uid).length).toBeGreaterThan(0);
  });

  it.each([
    [null, 4],
    ["hoaTienLienChau-b", 6],
  ] as const)("adds the Bí Kíp arrow to %s", (variantId, count) => {
    const arena = arenaFor("hoaTienLienChau", variantId, {
      manuals: ["manual:tienThuatLuc"],
    });
    const { uid } = arena.spawn(60, 0);

    expect(amounts(castOnce(arena, 1.5), uid)).toHaveLength(count);
  });
});

describe("phiDaoHoiToan", () => {
  it("hits once outbound and once on the way back", () => {
    const arena = arenaFor("phiDaoHoiToan");
    const { uid } = arena.spawn(150, 0);

    expect(amounts(castOnce(arena, 2), uid)).toEqual(repeated(2, 25));
    expect(arena.rt.projectiles.count).toBe(0);
  });

  it("throws three 0.75 blades in a fan with Tam Yến Hồi Sào", () => {
    const arena = arenaFor("phiDaoHoiToan", "phiDaoHoiToan-a");
    const targets = [-0.8, 0, 0.8].map((angle) => {
      const distance = angle === 0 ? 198 : 200;
      return arena.spawn(
        Math.cos(angle) * distance,
        Math.sin(angle) * distance,
      );
    });
    const events = castOnce(arena, 2);

    for (const { uid } of targets) {
      expect(amounts(events, uid)).toEqual(repeated(2, 35.85));
    }
  });

  it("hangs at the far end for three hits with Huyền Đao Trụ Hỏa", () => {
    const arena = arenaFor("phiDaoHoiToan", "phiDaoHoiToan-b");
    const { uid } = arena.spawn(280, 0);

    expect(amounts(castOnce(arena, 3), uid)).toEqual(repeated(5, 28.68));
  });
});

describe("viemBocTram", () => {
  it("strikes the same target twice", () => {
    const arena = arenaFor("viemBocTram");
    const { uid } = arena.spawn(60, 0);

    expect(amounts(castOnce(arena, 1), uid)).toEqual(repeated(2, 20));
  });

  it("explodes on a kill with Bộc Liệt Trảm", () => {
    const arena = arenaFor("viemBocTram", "viemBocTram-a");
    const victim = arena.spawn(60, 0);
    arena.rt.enemies.hp[victim.slot] = 10;
    const neighbor = arena.spawn(60, 95);

    expect(amounts(castOnce(arena, 1), neighbor.uid)).toEqual(
      repeated(1, 40.4),
    );
  });

  it("executes below 35% HP with Tuyệt Mệnh Trảm", () => {
    const arena = arenaFor("viemBocTram", "viemBocTram-b");
    const { slot, uid } = arena.spawn(60, 0);
    arena.rt.enemies.hp[slot] = arena.rt.enemies.maxHp[slot]! * 0.3;

    expect(amounts(castOnce(arena, 1), uid)).toEqual(
      repeated(2, 52.52 * 1.35),
    );
  });
});

describe("hoaVuManThien", () => {
  it.each([
    [null, 10, 9],
    ["hoaVuManThien-b", 10, 26.235],
  ] as const)("rains %s for %i ticks", (variantId, ticks, damage) => {
    const arena = arenaFor("hoaVuManThien", variantId);
    const { uid } = arena.spawn(150, 0);

    expect(amounts(castOnce(arena, 4), uid)).toEqual(repeated(ticks, damage));
  });

  it.each([
    [4, 8.4],
    [6, 11.4],
  ] as const)(
    "leaves flat ground fire at level %i with Liêu Nguyên Hỏa Vũ",
    (level, tick) => {
      const arena = arenaFor("hoaVuManThien", "hoaVuManThien-a", {}, level);
      const { uid } = arena.spawn(150, 0);
      const dealt = amounts(castOnce(arena, 7), uid);

      expect(dealt).toHaveLength(12 + 4);
      expect(dealt.slice(-4)).toEqual(repeated(4, tick));
    },
  );

  it("scales ground fire with hero damage but not with the zone tick", () => {
    const arena = arenaFor("hoaVuManThien", "hoaVuManThien-a", {
      damageMultiplier: 2,
    });
    const { uid } = arena.spawn(150, 0);
    const dealt = amounts(castOnce(arena, 7), uid);

    expect(dealt[0]).toBeCloseTo(15.105 * 2);
    expect(dealt.at(-1)).toBeCloseTo(8.4 * 2);
  });
});

describe("xichViemXung", () => {
  it.each([null, "xichViemXung-a", "xichViemXung-b"] as const)(
    "sends a fire clone for %s while the hero stays put",
    (variantId) => {
      const arena = arenaFor("xichViemXung", variantId);
      const { hero } = arena.rt.snapshot;
      const { x, z } = hero;
      arena.spawn(150, 0);
      arena.run(1);
      arena.rt.skillBar.active[0]!.cooldownSeconds = 999;
      arena.run(seconds(0.15));

      expect(arena.rt.projectiles.count).toBeGreaterThan(0);
      arena.run(seconds(3));
      expect([hero.x, hero.z]).toEqual([x, z]);
      expect(arena.rt.projectiles.count).toBe(0);
    },
  );

  it("cuts everything along its 220 su line", () => {
    const arena = arenaFor("xichViemXung");
    const near = arena.spawn(150, 0);
    const far = arena.spawn(225, 0);
    const beside = arena.spawn(150, 90);
    const events = castOnce(arena, 1);

    expect(amounts(events, near.uid)).toEqual(repeated(1, 82));
    expect(amounts(events, far.uid)).toHaveLength(1);
    expect(amounts(events, beside.uid)).toHaveLength(0);
  });

  it("leaves a fire trail with flat ticks with Hỏa Lộ", () => {
    const arena = arenaFor("xichViemXung", "xichViemXung-a");
    const { uid } = arena.spawn(150, 0);
    const dealt = amounts(castOnce(arena, 4), uid);

    expect(dealt[0]).toBeCloseTo(120.4);
    expect(dealt.slice(1)).toEqual(repeated(5, 13.9));
  });

  it("dashes twice 0.3s apart with Song Xung Phá", () => {
    const arena = arenaFor("xichViemXung", "xichViemXung-b");
    const { uid } = arena.spawn(150, 0);
    const hits = hitsIn(castOnce(arena, 1.5), uid);

    expect(hits.map((hit) => hit.amount)).toEqual(repeated(2, 96.32));
    expect(hits[1]!.tick - hits[0]!.tick).toBe(seconds(0.3));
  });
});

describe("phuongHoangNietBan", () => {
  it("strikes once", () => {
    const arena = arenaFor("phuongHoangNietBan");
    const { uid } = arena.spawn(150, 0);

    expect(amounts(castOnce(arena, 1.5), uid)).toEqual(repeated(1, 215));
  });

  it("widens and burns the ground with Phượng Vũ Cửu Thiên", () => {
    const arena = arenaFor("phuongHoangNietBan", "phuongHoangNietBan-a");
    const center = arena.spawn(150, 0);
    const edge = arena.spawn(280, 0);
    const events = castOnce(arena, 4);

    expect(amounts(events, center.uid)).toEqual([
      expect.closeTo(365.2, 0),
      ...repeated(4, 29.2),
    ]);
    expect(amounts(events, edge.uid)).toHaveLength(1);
  });

  it("executes and heals 4% once per cast with Niết Bàn Trùng Sinh", () => {
    const arena = arenaFor("phuongHoangNietBan", "phuongHoangNietBan-b");
    const victims = [arena.spawn(150, 0), arena.spawn(170, 0)];
    for (const { slot } of victims) arena.rt.enemies.hp[slot] = 10;
    arena.rt.snapshot.hero.hp = 500;
    castOnce(arena, 1.5);

    expect(arena.rt.snapshot.hero.hp).toBe(540);
  });
});

describe("wide strike falloff", () => {
  const crowd = [
    [48, 30],
    [0, -44],
    [0, 38],
    [34, 0],
    [0, 0],
  ] as const;

  it.each([
    ["phuongHoangNietBan", "phuongHoangNietBan-a", 365.2],
    ["viemBocTram", "viemBocTram-a", 40.4],
  ] as const)(
    "fades %s from the 4th target out from the impact",
    (skillId, variantId, damage) => {
      const arena = arenaFor(skillId, variantId);
      const farToNear = crowd.map(([dx, dz]) => arena.spawn(100 + dx, dz));
      const events = castOnce(arena, 1);
      const shares = [1, 1, 1, 0.8, 1 / 1.5];

      for (const [rank, { uid }] of farToNear.reverse().entries()) {
        expect(amounts(events, uid)[0]).toBeCloseTo(damage * shares[rank]!, 1);
      }
    },
  );
});

describe("manual aim", () => {
  it("keeps arrows on the aimed line after the hero passes the point", () => {
    const arena = arenaFor("hoaTienLienChau");
    const aim = { autoAim: false, aimX: 1, aimZ: 0, moveX: 1 };
    arena.spawn(0, 20);
    const headings: number[] = [];
    for (let tick = 0; tick < seconds(0.4); tick += 1) {
      arena.run(1, aim);
      arena.rt.skillBar.active[0]!.cooldownSeconds = 999;
      const { count, buffer } = arena.rt.projectiles;
      for (let slot = 0; slot < count; slot += 1) {
        headings.push(Math.abs(buffer.facingRadians[slot]!));
      }
    }

    expect(arena.rt.snapshot.hero.x).toBeGreaterThan(20);
    expect(headings.length).toBeGreaterThan(0);
    expect(Math.max(...headings)).toBeLessThanOrEqual(0.04 + 1e-6);
  });

  it("fires along the aim held at release, not at cast start", () => {
    const arena = arenaFor("hoaTienLienChau");
    arena.spawn(100, 0);
    arena.run(1, { autoAim: false, aimX: 1, aimZ: 0 });
    arena.run(seconds(0.4), { autoAim: false, aimX: 0, aimZ: 1 });

    const { count, buffer } = arena.rt.projectiles;
    expect(count).toBeGreaterThan(0);
    for (let slot = 0; slot < count; slot += 1) {
      expect(buffer.facingRadians[slot]).toBeCloseTo(Math.PI / 2, 1);
    }
  });
});

function buffArena(buff: "phanThanQuyet" | "nhienHuyetCong") {
  return createGearArena({ school: "lietHoa", buffs: [buff] });
}

describe("Liệt Hỏa buffs", () => {
  it("shields 15% Max HP and burns around Phần Thân", () => {
    const arena = buffArena("phanThanQuyet");
    const { uid } = arena.spawn(50, 0);
    const events = arena.run(1, { buffSlot0: true });

    expect(arena.rt.snapshot.hero.shield).toBe(150);
    events.push(...arena.run(seconds(7)));
    expect(amounts(events, uid)).toEqual(repeated(12, 7));
    expect(arena.rt.snapshot.hero.shield).toBe(0);
  });

  it.each([
    [1000, 960],
    [500, 480],
    [1.02, 1],
    [1, 1],
  ])("burns 4%% of %f current HP with Nhiên Huyết", (hp, left) => {
    const arena = buffArena("nhienHuyetCong");
    arena.rt.snapshot.hero.hp = hp;
    arena.run(1, { buffSlot0: true });

    expect(arena.rt.snapshot.hero.hp).toBeCloseTo(left);
    expect(arena.rt.status).toBe("running");
  });

  it("adds 12% damage with Nhiên Huyết", () => {
    const arena = arenaFor("hoaTienLienChau", null, {
      buffs: ["nhienHuyetCong"],
    });
    arena.rt.skillBar.active[0]!.cooldownSeconds = 999;
    const { uid } = arena.spawn(60, 0);
    arena.run(1, { buffSlot0: true });
    arena.rt.skillBar.active[0]!.cooldownSeconds = 0;

    expect(amounts(castOnce(arena, 1), uid)).toEqual(repeated(3, 10.976));
  });
});
