import { describe, expect, test } from "vitest";
import {
  affixBit,
  createRng,
  eliteAffixRange,
  seedRngState,
  type AffixId,
  type EnemyArchetype,
} from "../../src/contracts/index.ts";
import {
  grantAffixes,
  rollAffixMask,
  rollEliteAffixes,
} from "../../src/sim/affixes.ts";
import { ACTION } from "../../src/sim/enemies/profile.ts";
import {
  ALL_AFFIXES,
  arenaFor,
  elite,
  freezeAttacks,
  hpOf,
  idsIn,
  KIND,
  linkOf,
  phanChanTarget,
  strike,
} from "./affixes.harness.ts";
import { createArena, ofType, type Arena } from "./zone12.harness.ts";

const PAIRS = [
  ["tanKhi", "hoGiap"],
  ["hoaHoan", "hanSuong"],
  ["hoaHoan", "phanChan"],
  ["hanSuong", "phanChan"],
] as const;

function rolls(
  pool: readonly AffixId[],
  archetype?: EnemyArchetype,
): number[] {
  const rng = createRng(seedRngState(5, "combat"));
  const range = eliteAffixRange(30);
  return Array.from({ length: 2000 }, () =>
    rollAffixMask(rng, pool, 30, range, archetype),
  );
}

describe("forbidden combinations", () => {
  test.each(PAIRS)("%s never comes with %s", (first, second) => {
    const masks = rolls([first, second]);
    expect(masks.every((mask) => idsIn(mask).length === 1)).toBe(true);
    expect(new Set(masks.flatMap(idsIn))).toEqual(new Set([first, second]));
  });

  test("holds across the full pool without losing a slot", () => {
    for (const mask of rolls(ALL_AFFIXES)) {
      const ids = idsIn(mask);
      expect(ids).toHaveLength(2);
      for (const pair of PAIRS) {
        expect(pair.every((id) => ids.includes(id))).toBe(false);
      }
    }
  });

  test("bombers never draw phanTach", () => {
    const split = affixBit("phanTach");
    const bomber = rolls(ALL_AFFIXES, "bomber");
    expect(bomber.some((mask) => (mask & split) !== 0)).toBe(false);
    const chaser = rolls(ALL_AFFIXES, "chaser");
    expect(chaser.some((mask) => (mask & split) !== 0)).toBe(true);
  });

  test.each([
    ["enemy:dangDong", 0],
    [KIND, affixBit("phanTach")],
  ] as const)("an elite %s rolls mask %i from phanTach", (kind, expected) => {
    const arena = createArena({
      wave: 16,
      morphology: "elite",
      affixPool: ["phanTach"],
    });
    const slot = arena.slotOf(arena.spawn(kind, 300, 0));
    rollEliteAffixes(arena.rt, slot);
    expect(arena.rt.enemies.buffer.affixMask[slot]).toBe(expected);
  });
});

describe("lienKet pairs", () => {
  test("a hit on the partner without the affix moves 30% back", () => {
    const arena = arenaFor();
    const full = strike(arena, elite(arena, -600, 0), 1000);
    const carrier = elite(arena, 300, 0, "lienKet");
    const partner = elite(arena, 420, 0);
    arena.run(1);
    expect(linkOf(arena, partner)).toBe(carrier);
    const before = hpOf(arena, carrier);
    expect(strike(arena, partner, 1000)).toBeCloseTo(full * 0.7);
    expect(before - hpOf(arena, carrier)).toBeCloseTo(full * 0.3);
  });

  test("three elites form one pair, not a chain", () => {
    const arena = arenaFor();
    const first = elite(arena, 200, 0, "lienKet");
    const second = elite(arena, 320, 0, "lienKet");
    const third = elite(arena, 440, 0, "lienKet");
    arena.run(2);
    expect(linkOf(arena, first)).toBe(second);
    expect(linkOf(arena, second)).toBe(first);
    expect(linkOf(arena, third)).toBe(0);
    const others = [hpOf(arena, first), hpOf(arena, second)];
    strike(arena, third, 1000);
    expect([hpOf(arena, first), hpOf(arena, second)]).toEqual(others);
  });

  test("clears both ends when the carrier dies or walks away", () => {
    const arena = arenaFor();
    const carrier = elite(arena, 300, 0, "lienKet");
    const partner = elite(arena, 420, 0);
    arena.run(1);
    arena.rt.enemies.buffer.x[arena.slotOf(carrier)] = -300;
    arena.run(1);
    expect(linkOf(arena, carrier)).toBe(0);
    expect(linkOf(arena, partner)).toBe(0);
    arena.rt.enemies.buffer.x[arena.slotOf(carrier)] = 300;
    arena.run(1);
    expect(linkOf(arena, partner)).toBe(carrier);
    strike(arena, carrier, 1e12);
    arena.run(1);
    expect(linkOf(arena, partner)).toBe(0);
  });

  test("overkill shares only 30% of the HP actually lost", () => {
    const arena = arenaFor();
    const carrier = elite(arena, 300, 0, "lienKet");
    const partner = elite(arena, 420, 0);
    arena.run(1);
    const carrierHp = hpOf(arena, carrier);
    const partnerHp = hpOf(arena, partner);
    strike(arena, carrier, 1e12);
    expect(partnerHp - hpOf(arena, partner)).toBeCloseTo(carrierHp * 0.3);
  });
});

function walker(arena: Arena, x: number, affix: AffixId): number {
  const uid = elite(arena, x, 0, affix);
  arena.rt.enemies.speed[arena.slotOf(uid)] = 120;
  return uid;
}

describe("self-anchored windup", () => {
  test.each(["hoaHoan", "phanChan"] as const)(
    "%s holds a moving elite at the centre",
    (affix) => {
      const arena = arenaFor();
      const { rt } = arena;
      const uid = walker(arena, 500, affix);
      if (affix === "hoaHoan") {
        rt.enemies.hoaHoanCooldown[arena.slotOf(uid)] = 0;
      } else {
        phanChanTarget(arena, uid)(0.2);
      }
      arena.runUntil(() => rt.telegraphs.count > 0);
      const centre = rt.telegraphs.buffer.x[0]!;
      while (rt.telegraphs.count > 0) {
        expect(arena.xOf(uid)).toBe(centre);
        arena.run(1);
      }
      arena.seconds(0.2);
      expect(arena.xOf(uid)).toBeLessThan(centre);
    },
  );

  test("never overlaps a lunge", () => {
    const arena = arenaFor();
    const { rt } = arena;
    const uid = arena.spawn("enemy:thietGiac", 200, 0);
    const slot = arena.slotOf(uid);
    grantAffixes(rt, slot, affixBit("hoaHoan"));
    arena.runUntil(() => rt.enemies.lungeWindup[slot] === 1);
    rt.enemies.hoaHoanCooldown[slot] = 0;
    arena.runUntil(() => rt.enemies.affixWindupSeconds[slot]! > 0);
    const centre = arena.xOf(uid);
    expect(centre).toBeLessThan(0);
    rt.enemies.stunSeconds[slot] = 0;
    rt.enemies.cooldownsByAttack.fill(0);
    while (rt.enemies.affixWindupSeconds[slot]! > 0) {
      expect(rt.enemies.behaviorState[slot]).not.toBe(ACTION.lunge);
      expect(arena.xOf(uid)).toBe(centre);
      arena.run(1);
    }
  });
});

describe("blocked casts", () => {
  test.each([
    ["guarding", "hoaHoan"],
    ["guarding", "hanSuong"],
    ["lunging", "hanSuong"],
  ] as const)("a %s elite does not cast %s", (state, affix) => {
    const arena = arenaFor();
    const { enemies, telegraphs } = arena.rt;
    const uid = elite(arena, 300, 0, affix);
    const slot = arena.slotOf(uid);
    enemies.hoaHoanCooldown[slot] = 0;
    enemies.hanSuongCooldown[slot] = 0;
    if (state === "guarding") enemies.guardSeconds[slot] = 0.5;
    else enemies.behaviorState[slot] = ACTION.lunge;
    arena.seconds(0.4);
    expect(telegraphs.count).toBe(0);
    enemies.behaviorState[slot] = ACTION.idle;
    arena.seconds(0.2);
    expect(telegraphs.count).toBe(1);
  });

  test("a stun after a 15% burst delays phanChan, not drops it", () => {
    const arena = arenaFor();
    const uid = elite(arena, 300, 0, "phanChan");
    freezeAttacks(arena, uid);
    phanChanTarget(arena, uid)(0.16);
    arena.rt.enemies.stunSeconds[arena.slotOf(uid)] = 2;
    const stunned = arena.seconds(1.9);
    expect(ofType(stunned, "affixTriggered")).toHaveLength(0);
    const released = arena.seconds(0.2);
    expect(ofType(released, "affixTriggered")).toHaveLength(1);
    const after = arena.seconds(8);
    expect(ofType(after, "affixTriggered")).toHaveLength(0);
  });
});
