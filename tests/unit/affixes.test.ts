import { describe, expect, test } from "vitest";
import {
  affixBit,
  createRng,
  eliteAffixRange,
  seedRngState,
  type AffixId,
} from "../../src/contracts/index.ts";
import {
  ELITE_AFFIX_SPECS,
  validateEliteAffixSpecs,
  WAVE_TABLES_01_10,
  ZONE12_ENEMIES,
} from "../../src/data/index.ts";
import {
  armorMitigation,
  effectiveArmorPen,
} from "../../src/rules/damage.ts";
import { grantAffixes, rollAffixMask } from "../../src/sim/affixes.ts";
import { placeEnemy } from "../../src/sim/combat/spawns.ts";
import { hitEnemy } from "../../src/sim/combat/strikes.ts";
import type { HitSource } from "../../src/sim/definitions.ts";
import { runWaveSpec } from "../../src/sim/run/waveSetup.ts";
import { createArena, ofType, type Arena } from "./zone12.harness.ts";

const KIND = "enemy:cuocPhi";
const kindSpec = ZONE12_ENEMIES.find((enemy) => enemy.id === KIND)!;
const ALL_AFFIXES = ELITE_AFFIX_SPECS.map((spec) => spec.id);

const arenaFor = () => createArena({ wave: 16, morphology: "elite" });

function maskOf(...affixes: readonly AffixId[]): number {
  return affixes.reduce((mask, id) => mask | affixBit(id), 0);
}

function idsIn(mask: number): AffixId[] {
  return ALL_AFFIXES.filter((id) => (mask & affixBit(id)) !== 0);
}

function freeze(arena: Arena, uid: number): void {
  const { enemies } = arena.rt;
  const slot = arena.slotOf(uid);
  enemies.speed[slot] = 0;
  enemies.contactCooldown[slot] = Infinity;
  const stride = enemies.cooldownsByAttack.length / enemies.buffer.capacity;
  enemies.cooldownsByAttack.fill(Infinity, slot * stride, (slot + 1) * stride);
}

function elite(
  arena: Arena,
  x: number,
  z: number,
  ...affixes: readonly AffixId[]
): number {
  const uid = arena.spawn(KIND, x, z);
  grantAffixes(arena.rt, arena.slotOf(uid), maskOf(...affixes));
  freeze(arena, uid);
  return uid;
}

function strike(
  arena: Arena,
  uid: number,
  damage: number,
  aoeRadius: number | null = 70,
): number {
  const source: HitSource = {
    skillId: "lienLoi",
    element: "kim",
    tags: [],
    damage,
    aoeRadius,
  };
  const slot = arena.slotOf(uid);
  const before = arena.rt.enemies.hp[slot]!;
  hitEnemy(arena.rt, slot, source, 1);
  return before - arena.rt.enemies.hp[slot]!;
}

const hpOf = (arena: Arena, uid: number) =>
  arena.rt.enemies.hp[arena.slotOf(uid)]!;

const telegraphStarts = (arena: Arena, seconds: number) =>
  ofType(arena.seconds(seconds), "telegraphStarted");

test("the eight affix specs pass validation", () => {
  expect(validateEliteAffixSpecs(ELITE_AFFIX_SPECS)).toEqual([]);
  expect(ALL_AFFIXES).toHaveLength(8);
});

describe("rolling", () => {
  const roll = (seed: number, pool: readonly AffixId[], wave: number) => {
    const rng = createRng(seedRngState(seed, "combat"));
    return Array.from({ length: 200 }, () => rollAffixMask(rng, pool, wave));
  };

  test("is deterministic, without replacement and within the range", () => {
    for (const wave of [8, 16, 23, 30]) {
      const masks = roll(7, ALL_AFFIXES, wave);
      expect(masks).toEqual(roll(7, ALL_AFFIXES, wave));
      const { min, max } = eliteAffixRange(wave);
      for (const mask of masks) {
        expect(idsIn(mask).length).toBeGreaterThanOrEqual(min);
        expect(idsIn(mask).length).toBeLessThanOrEqual(max);
      }
    }
  });

  test("only draws available affixes from the pool", () => {
    const drawn = new Set(roll(3, ALL_AFFIXES, 3).flatMap(idsIn));
    expect([...drawn].sort()).toEqual(["hoGiap", "tanKhi", "tocHanh"]);
    const pooled = new Set(roll(3, ["hoaHoan"], 30).flatMap(idsIn));
    expect([...pooled]).toEqual(["hoaHoan"]);
    expect(roll(3, [], 30).every((mask) => mask === 0)).toBe(true);
  });

  test("follows the spawn weights", () => {
    const rng = createRng(seedRngState(11, "combat"));
    let split = 0;
    const draws = 18_000;
    for (let draw = 0; draw < draws; draw += 1) {
      const mask = rollAffixMask(rng, ["tanKhi", "phanTach"], 11);
      if (mask === affixBit("phanTach")) split += 1;
    }
    expect(split / draws).toBeCloseTo(0.8 / 1.8, 1);
  });

  test("elite waves roll the table pool on planned spawns", () => {
    const table = WAVE_TABLES_01_10[7]!;
    const { affixPool } = runWaveSpec(table, "elite");
    expect(affixPool).toEqual(table.affixPool);
    const masks = () => {
      const arena = createArena({ wave: 8, morphology: "elite", affixPool });
      arena.seconds(3);
      const { buffer } = arena.rt.enemies;
      return Array.from(buffer.affixMask.subarray(0, buffer.count));
    };
    const first = masks();
    expect(first.length).toBeGreaterThan(0);
    for (const mask of first) {
      expect(idsIn(mask)).toHaveLength(1);
      expect(affixPool).toContain(idsIn(mask)[0]);
    }
    expect(masks()).toEqual(first);
  });

  test("other morphologies never roll affixes", () => {
    const arena = createArena({ wave: 8, affixPool: ALL_AFFIXES });
    arena.seconds(3);
    const { buffer } = arena.rt.enemies;
    expect(buffer.count).toBeGreaterThan(0);
    expect(buffer.affixMask.every((mask) => mask === 0)).toBe(true);
  });
});

describe("passive affixes", () => {
  test("tanKhi reduces only wide hits, exactly once", () => {
    const arena = arenaFor();
    const plain = elite(arena, 300, 0);
    const spread = elite(arena, -300, 0, "tanKhi");
    for (const [radius, ratio] of [
      [120, 0.7],
      [91, 0.7],
      [90, 1],
      [40, 1],
    ] as const) {
      expect(strike(arena, spread, 1000, radius)).toBeCloseTo(
        strike(arena, plain, 1000, radius) * ratio,
      );
    }
  });

  test("hoGiap adds flat armor that narrow hits still pierce", () => {
    const arena = arenaFor();
    const plain = elite(arena, 300, 0);
    const armored = elite(arena, -300, 0, "hoGiap");
    const armor = arena.rt.enemies.armor[arena.slotOf(armored)]!;
    expect(armor).toBe(kindSpec.armor + 40);
    const { armorPen } = arena.rt.stats;
    for (const [radius, shape] of [
      [70, "medium"],
      [40, "narrow"],
    ] as const) {
      const pen = effectiveArmorPen(armorPen, shape);
      expect(
        strike(arena, armored, 1000, radius) /
          strike(arena, plain, 1000, radius),
      ).toBeCloseTo(
        armorMitigation(armor, pen) / armorMitigation(kindSpec.armor, pen),
      );
    }
  });

  test("tocHanh speeds movement and cooldowns but not the windup", () => {
    const measure = (...affixes: readonly AffixId[]) => {
      const arena = arenaFor();
      const uid = arena.spawn(KIND, 500, 0);
      grantAffixes(arena.rt, arena.slotOf(uid), maskOf(...affixes));
      const start = arena.xOf(uid);
      arena.seconds(1);
      const travelled = start - arena.xOf(uid);
      arena.runUntil(() => arena.rt.telegraphs.count > 0);
      const slot = arena.slotOf(uid);
      return {
        travelled,
        cooldown: arena.rt.enemies.cooldownsByAttack[slot * 8]!,
        windup: arena.rt.telegraphs.durationSeconds[0]!,
      };
    };
    const plain = measure();
    const hasted = measure("tocHanh");
    expect(hasted.travelled).toBeCloseTo(plain.travelled * 1.35, 0);
    expect(hasted.cooldown).toBeCloseTo(plain.cooldown * 0.8);
    expect(hasted.windup).toBe(plain.windup);
  });
});

describe("phanTach", () => {
  function parent(arena: Arena): number {
    const { rt } = arena;
    const kindIndex = rt.hostileKinds.indexOf(KIND);
    const slot = placeEnemy(rt, kindIndex, 400, 0, 1000, true);
    grantAffixes(rt, slot, maskOf("phanTach"));
    const uid = rt.enemies.buffer.uid[slot]!;
    freeze(arena, uid);
    return uid;
  }

  test("splits into two weak children that do not count", () => {
    const arena = arenaFor();
    const { rt } = arena;
    const uid = parent(arena);
    const bystander = elite(arena, -600, 0);
    const damage = rt.enemies.damage[arena.slotOf(uid)]!;
    strike(arena, uid, 1e9);
    const events = arena.run(1);
    const triggered = ofType(events, "affixTriggered");
    expect(triggered.map((event) => event.affixId)).toEqual(["phanTach"]);
    const { enemies, pickups } = rt;
    expect(enemies.count).toBe(3);
    const children = [1, 2].map((slot) => enemies.buffer.uid[slot]!);
    for (const child of children) {
      const slot = arena.slotOf(child);
      expect(child).not.toBe(bystander);
      expect(enemies.hp[slot]).toBeCloseTo(200);
      expect(enemies.buffer.radius[slot]).toBeCloseTo(kindSpec.radius * 0.75);
      expect(enemies.damage[slot]).toBeCloseTo(damage * 0.6);
      expect(enemies.buffer.affixMask[slot]).toBe(0);
      expect(enemies.xpReward[slot]).toBe(0);
      expect(enemies.countsTowardWave[slot]).toBe(0);
    }
    const remaining = rt.remainingHp;
    const drops = pickups.count;
    for (const child of children) strike(arena, child, 1e9);
    arena.run(1);
    expect(enemies.count).toBe(1);
    expect(rt.remainingHp).toBe(remaining);
    expect(pickups.count).toBe(drops);
  });

  test("drops the excess child when the pool is full", () => {
    const arena = arenaFor();
    const { enemies } = arena.rt;
    const uid = parent(arena);
    while (!enemies.full) freeze(arena, arena.spawn(KIND, -600, 0));
    strike(arena, uid, 1e9);
    expect(() => arena.run(1)).not.toThrow();
    expect(enemies.count).toBe(enemies.buffer.capacity);
  });
});

describe("periodic casts", () => {
  test("hoaHoan erupts a ring every 6s with a safe core", () => {
    const arena = arenaFor();
    const { rt } = arena;
    const uid = elite(arena, 100, 0, "hoaHoan");
    expect(telegraphStarts(arena, 5.9)).toHaveLength(0);
    arena.runUntil(() => rt.telegraphs.count > 0);
    expect(arena.telegraphExtents()).toEqual([[50, 130]]);
    expect(rt.telegraphs.durationSeconds[0]).toBeCloseTo(0.9);
    expect(rt.telegraphs.buffer.x[0]).toBe(arena.xOf(uid));
    expect(rt.telegraphs.damage[0]).toBeCloseTo(
      rt.enemies.damage[arena.slotOf(uid)]! * 0.8,
    );
    expect(ofType(arena.seconds(1), "heroDamaged")).toHaveLength(1);
    for (const heroX of [80, -60]) {
      arena.moveHero(heroX);
      const events = arena.seconds(6);
      expect(ofType(events, "telegraphResolved")).toHaveLength(1);
      expect(ofType(events, "heroDamaged")).toHaveLength(0);
    }
  });

  test("hanSuong marks the hero and leaves a ticking frost field", () => {
    const arena = arenaFor();
    const { rt } = arena;
    const uid = elite(arena, 400, 0, "hanSuong");
    arena.moveHero(20, 30);
    arena.runUntil(() => rt.telegraphs.count > 0);
    const castTick = rt.snapshot.tick;
    expect(arena.telegraphExtents()).toEqual([[75, 0]]);
    expect(rt.telegraphs.durationSeconds[0]).toBeCloseTo(0.9);
    expect(rt.telegraphs.buffer.x[0]).toBe(20);
    expect(rt.telegraphs.buffer.z[0]).toBe(30);
    arena.runUntil(() => rt.fields.count > 0);
    const damage = rt.enemies.damage[arena.slotOf(uid)]!;
    expect(rt.fields.damage[0]).toBeCloseTo(damage * 0.25);
    expect(rt.fields.tickSeconds[0]).toBeCloseTo(0.5);
    expect(rt.fields.durationSeconds[0]).toBeCloseTo(3);
    expect(ofType(arena.seconds(0.45), "heroDamaged")).toHaveLength(0);
    const ticks = ofType(arena.seconds(2.65), "heroDamaged").length;
    expect(ticks).toBeGreaterThanOrEqual(5);
    expect(ticks).toBeLessThanOrEqual(6);
    expect(rt.fields.count).toBe(0);
    arena.runUntil(() => rt.telegraphs.count > 0);
    expect((rt.snapshot.tick - castTick) / 60).toBeCloseTo(7, 1);
  });

  test("an elite killed mid-cast cancels its telegraph", () => {
    const arena = arenaFor();
    const uid = elite(arena, 100, 0, "hoaHoan");
    arena.runUntil(() => arena.rt.telegraphs.count > 0);
    strike(arena, uid, 1e12);
    const events = arena.seconds(1.5);
    expect(ofType(events, "heroDamaged")).toHaveLength(0);
    expect(arena.rt.telegraphs.count).toBe(0);
  });
});

describe("lienKet", () => {
  const linkOf = (arena: Arena, uid: number) =>
    arena.rt.enemies.linkPartnerUid[arena.slotOf(uid)];

  test("moves 30% to the nearest elite without bouncing back", () => {
    const arena = arenaFor();
    const solo = elite(arena, -600, 0);
    const full = strike(arena, solo, 1000);
    const holder = elite(arena, 300, 0, "lienKet");
    const far = elite(arena, 300, 250, "lienKet");
    const near = elite(arena, 420, 0, "lienKet");
    arena.run(1);
    expect(linkOf(arena, holder)).toBe(near);
    expect(linkOf(arena, near)).toBe(holder);
    const nearHp = hpOf(arena, near);
    const farHp = hpOf(arena, far);
    expect(strike(arena, holder, 1000)).toBeCloseTo(full * 0.7);
    expect(nearHp - hpOf(arena, near)).toBeCloseTo(full * 0.3);
    expect(hpOf(arena, far)).toBe(farHp);
  });

  test("breaks on death or distance and does nothing alone", () => {
    const arena = arenaFor();
    const holder = elite(arena, 0, 300, "lienKet");
    arena.run(1);
    const full = strike(arena, holder, 1000);
    expect(linkOf(arena, holder)).toBe(0);
    const partner = elite(arena, 261, 300);
    arena.run(1);
    expect(linkOf(arena, holder)).toBe(0);
    const { x } = arena.rt.enemies.buffer;
    x[arena.slotOf(partner)] = 259;
    arena.run(1);
    expect(linkOf(arena, holder)).toBe(partner);
    x[arena.slotOf(partner)] = 400;
    expect(strike(arena, holder, 1000)).toBeCloseTo(full);
    x[arena.slotOf(partner)] = 100;
    expect(strike(arena, holder, 1000)).toBeCloseTo(full * 0.7);
    strike(arena, partner, 1e12);
    expect(strike(arena, holder, 1000)).toBeCloseTo(full);
    arena.run(1);
    expect(linkOf(arena, holder)).toBe(0);
  });
});

describe("phanChan", () => {
  function shaken() {
    const arena = arenaFor();
    const uid = elite(arena, 80, 0, "phanChan");
    const slot = arena.slotOf(uid);
    const { enemies } = arena.rt;
    const unit = strike(arena, uid, 1000) / 1000;
    enemies.damageWindow.fill(0);
    enemies.maxHp[slot] = 1e6;
    enemies.hp[slot] = 1e6;
    const lose = (share: number) => strike(arena, uid, (share * 1e6) / unit);
    return { arena, uid, lose };
  }

  test("answers a 15% burst with a delayed ring and then cools down", () => {
    const { arena, uid, lose } = shaken();
    const { rt } = arena;
    const heroHp = rt.snapshot.hero.hp;
    lose(0.1501);
    expect(rt.snapshot.hero.hp).toBe(heroHp);
    arena.run(1);
    expect(arena.telegraphExtents()).toEqual([[110, 0]]);
    expect(rt.telegraphs.durationSeconds[0]).toBeCloseTo(0.8);
    expect(rt.telegraphs.buffer.x[0]).toBe(arena.xOf(uid));
    expect(rt.telegraphs.damage[0]).toBeCloseTo(
      rt.enemies.damage[arena.slotOf(uid)]! * 0.9,
    );
    expect(rt.snapshot.hero.hp).toBe(heroHp);
    expect(ofType(arena.seconds(1), "heroDamaged")).toHaveLength(1);
    lose(0.16);
    expect(telegraphStarts(arena, 3.9)).toHaveLength(0);
    arena.seconds(0.2);
    lose(0.16);
    expect(telegraphStarts(arena, 0.1)).toHaveLength(1);
  });

  test("only counts damage taken within one second", () => {
    const small = shaken();
    small.lose(0.149);
    expect(telegraphStarts(small.arena, 1.5)).toHaveLength(0);
    const slow = shaken();
    slow.lose(0.08);
    slow.arena.seconds(1.2);
    slow.lose(0.08);
    expect(telegraphStarts(slow.arena, 0.5)).toHaveLength(0);
    const fast = shaken();
    fast.lose(0.08);
    fast.arena.seconds(0.8);
    fast.lose(0.08);
    expect(telegraphStarts(fast.arena, 0.1)).toHaveLength(1);
  });
});
