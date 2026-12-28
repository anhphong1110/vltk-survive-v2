import { describe, expect, test } from "vitest";
import {
  skillDamageAtLevel,
  HUYEN_LOI_SKILL_SPECS,
  type ActiveSkillSpec,
} from "../../src/data/index.ts";
import type {
  ActiveSkillId,
  SkillLevel,
  SkillVariantId,
} from "../../src/contracts/index.ts";
import { BOSS, createArena, hitsIn } from "./skills.huyenLoi.harness.ts";

interface Cast {
  readonly skillId: ActiveSkillId;
  readonly variantId?: SkillVariantId;
  readonly level?: SkillLevel;
  readonly distance: number;
  readonly damage: number;
  readonly offsets: readonly number[];
  readonly finisher?: number;
}

const BURSTS = [0, 11, 22];
const lasting = (ticks: number, count: number) =>
  Array.from({ length: count }, (_, index) => Math.max(0, index * ticks - 1));

const CASTS: readonly Cast[] = [
  { skillId: "lienLoi", distance: 100, damage: 22, offsets: [0] },
  {
    skillId: "lienLoi",
    variantId: "lienLoi-a",
    distance: 100,
    damage: 41.4,
    offsets: [0],
  },
  {
    skillId: "lienLoi",
    variantId: "lienLoi-b",
    distance: 100,
    damage: 25.3,
    offsets: [0, 0, 0],
  },
  { skillId: "loiTrong", distance: 60, damage: 34, offsets: [0] },
  {
    skillId: "loiTrong",
    variantId: "loiTrong-a",
    distance: 60,
    damage: 35,
    offsets: BURSTS,
  },
  {
    skillId: "loiTrong",
    variantId: "loiTrong-b",
    distance: 60,
    damage: 112,
    offsets: [0],
  },
  { skillId: "tranPhu", distance: 100, damage: 13, offsets: lasting(30, 6) },
  {
    skillId: "tranPhu",
    variantId: "tranPhu-a",
    distance: 100,
    damage: 32.89,
    offsets: lasting(30, 7),
  },
  {
    skillId: "tranPhu",
    variantId: "tranPhu-b",
    distance: 100,
    damage: 28.6,
    offsets: lasting(30, 6),
    finisher: 114.4,
  },
  { skillId: "thienTeTanLoi", distance: 100, damage: 76, offsets: [0] },
  {
    skillId: "thienTeTanLoi",
    variantId: "thienTeTanLoi-a",
    distance: 100,
    damage: 92.4,
    offsets: [0],
  },
  {
    skillId: "thienTeTanLoi",
    variantId: "thienTeTanLoi-b",
    distance: 100,
    damage: 177.1,
    offsets: [0],
  },
  { skillId: "loiKiemTran", distance: 90, damage: 14, offsets: lasting(30, 8) },
  {
    skillId: "loiKiemTran",
    variantId: "loiKiemTran-a",
    distance: 90,
    damage: 29,
    offsets: lasting(21, 13),
  },
  {
    skillId: "loiKiemTran",
    variantId: "loiKiemTran-b",
    distance: 90,
    damage: 34.8,
    offsets: lasting(30, 8),
    finisher: 104.4,
  },
  { skillId: "lietDiaChan", distance: 100, damage: 72, offsets: [0] },
  {
    skillId: "lietDiaChan",
    variantId: "lietDiaChan-a",
    distance: 100,
    damage: 161.7,
    offsets: [0],
  },
  {
    skillId: "lietDiaChan",
    variantId: "lietDiaChan-b",
    distance: 100,
    damage: 80.85,
    offsets: BURSTS,
  },
];

function specOf(skillId: ActiveSkillId): ActiveSkillSpec {
  return HUYEN_LOI_SKILL_SPECS.find(
    (spec) => spec.id === skillId,
  ) as ActiveSkillSpec;
}

const ticksFor = (seconds: number) => Math.ceil(seconds * 60 - 1e-6);

function arenaFor(
  skillId: ActiveSkillId,
  variantId: SkillVariantId | null,
  attackSpeed = 1,
) {
  return createArena({
    actives: [{ skillId, level: variantId === null ? 1 : 4, variantId }],
    attackSpeed,
  });
}

describe("active skills and Lv4 variants", () => {
  test.each(CASTS)(
    "$skillId $variantId follows its phases and deals its damage",
    (cast) => {
      const spec = specOf(cast.skillId);
      const variantId = cast.variantId ?? null;
      const variant = spec.variants.find((entry) => entry.id === variantId);
      expect(cast.damage).toBeCloseTo(
        skillDamageAtLevel(spec, variant ? 4 : 1) *
          (variant?.damageMultiplier ?? 1),
      );
      const arena = arenaFor(cast.skillId, variantId);
      arena.spawn(cast.distance, 0);
      const events = arena.run(Math.round(spec.cooldownSeconds * 60));

      const { windup, active } = spec.phases;
      const phases = events.flatMap(({ tick, event }) =>
        event.type === "skillPhaseStarted" ? [[event.phase, tick]] : [],
      );
      const activeTick = 1 + ticksFor(windup);
      expect(phases).toStrictEqual([
        ["windup", 1],
        ["active", activeTick],
        ["recovery", 1 + ticksFor(windup + active)],
      ]);

      const hits = hitsIn(events);
      const regular = hits.slice(0, cast.offsets.length);
      expect(regular.map((hit) => hit.tick - activeTick)).toStrictEqual(
        cast.offsets,
      );
      for (const hit of regular) expect(hit.amount).toBeCloseTo(cast.damage, 3);
      const finishers = hits.slice(cast.offsets.length);
      expect(finishers).toHaveLength(cast.finisher === undefined ? 0 : 1);
      for (const hit of finishers) {
        expect(hit.amount).toBeCloseTo(cast.finisher!, 3);
      }
    },
  );

  test("keeps the base form below level 4", () => {
    const arena = createArena({
      actives: [{ skillId: "loiTrong", level: 3, variantId: "loiTrong-a" }],
    });
    arena.spawn(60, 0);
    const hits = hitsIn(arena.run(60));
    expect(hits.map((hit) => hit.amount)).toStrictEqual([58]);
  });

  test("lands every pulse when attack speed shortens the phase", () => {
    const arena = arenaFor("loiTrong", "loiTrong-a", 3);
    arena.spawn(60, 0);
    expect(hitsIn(arena.run(30))).toHaveLength(3);
  });
});

describe("delivery shapes", () => {
  test("Tam Trùng Lôi Cổ widens with each ring", () => {
    const arena = arenaFor("loiTrong", "loiTrong-a");
    const near = arena.spawn(60, 0);
    const far = arena.spawn(0, 150);
    const hits = hitsIn(arena.run(60));
    expect(hits.filter((hit) => hit.uid === near.uid)).toHaveLength(3);
    expect(hits.filter((hit) => hit.uid === far.uid)).toHaveLength(1);
  });

  test("Tam Tiêu Lôi strikes three different targets", () => {
    const arena = arenaFor("thienTeTanLoi", "thienTeTanLoi-a");
    const targets = [
      arena.spawn(100, 0),
      arena.spawn(0, 200),
      arena.spawn(-250, 0),
      arena.spawn(0, -350),
    ];
    const hits = hitsIn(arena.run(60));
    expect(hits.map((hit) => hit.uid)).toStrictEqual(
      targets.slice(0, 3).map((target) => target.uid),
    );
    expect(new Set(hits.map((hit) => hit.tick)).size).toBe(3);
  });

  test("Cửu Thiên Đoạn executes and stuns a wounded target", () => {
    const arena = arenaFor("thienTeTanLoi", "thienTeTanLoi-b");
    const { slot } = arena.spawn(100, 0);
    arena.rt.enemies.hp[slot] = arena.rt.enemies.maxHp[slot]! * 0.2;
    const hits = hitsIn(arena.run(1 + ticksFor(0.35)));
    expect(hits[0]!.amount).toBeCloseTo(177.1 * 1.4, 3);
    expect(arena.rt.enemies.stunSeconds[slot]).toBeCloseTo(0.5);
  });

  test("Dẫn Lôi Phù pulls enemies but not bosses", () => {
    for (const kind of [undefined, BOSS] as const) {
      const arena = arenaFor("tranPhu", "tranPhu-a");
      arena.spawn(100, 0);
      const { slot } = arena.spawn(190, 0, kind);
      arena.run(60);
      const { x } = arena.rt.enemies.buffer;
      if (kind === BOSS) expect(x[slot]).toBe(190);
      else expect(x[slot]).toBeLessThan(150);
    }
  });

  test("Hồi Lôi Kích skips a target killed mid-chain", () => {
    const arena = arenaFor("lienLoi", "lienLoi-b");
    const frail = arena.spawn(100, 0);
    const survivor = arena.spawn(200, 0);
    arena.rt.enemies.hp[frail.slot] = 1;
    const hits = hitsIn(arena.run(30));
    expect(hits.map((hit) => hit.uid)).toStrictEqual([
      frail.uid,
      survivor.uid,
      survivor.uid,
      survivor.uid,
    ]);
    [1, 25.3, 25.3, 25.3 * 0.8].forEach((amount, index) =>
      expect(hits[index]!.amount).toBeCloseTo(amount, 3),
    );
  });

  test("Liệt Địa Chấn only hits inside its cone", () => {
    const arena = arenaFor("lietDiaChan", null);
    const front = arena.spawn(90, 0);
    arena.spawn(-120, 0);
    const hits = hitsIn(arena.run(60));
    expect(hits.map((hit) => hit.uid)).toStrictEqual([front.uid]);
  });

  test("orbiting blades hit every ring target once per tick", () => {
    const arena = arenaFor("loiKiemTran", null);
    const ring = [
      arena.spawn(90, 0),
      arena.spawn(0, 90),
      arena.spawn(-90, 0),
      arena.spawn(0, -90),
    ];
    const hits = hitsIn(arena.run(300));
    for (const target of ring) {
      const ticks = hits
        .filter((hit) => hit.uid === target.uid)
        .map((hit) => hit.tick);
      expect(ticks).toHaveLength(8);
      expect(new Set(ticks).size).toBe(8);
    }
    expect(arena.rt.projectiles.count).toBe(0);
  });
});
