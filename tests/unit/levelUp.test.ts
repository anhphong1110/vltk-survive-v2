import { describe, expect, test } from "vitest";
import {
  createRng,
  seedRngState,
  SECT_SPECS,
  xpToNext,
  type HeroState,
  type SkillLevel,
} from "../../src/contracts/index.ts";
import {
  applyLevelUp,
  levelUpCandidates,
  rollLevelUpOptions,
  startingHero,
  variantChoicesFor,
} from "../../src/sim/index.ts";

const sect = SECT_SPECS.huyenLoi;
const anySkill = (): boolean => true;

function heroWith(actives: number, buffs: number, level: SkillLevel) {
  const hero: HeroState = {
    ...startingHero("huyenLoi"),
    activeSkills: sect.activeSkills
      .slice(0, actives)
      .map((skillId) => ({ skillId, level, variantId: null })),
    buffSkills: sect.buffSkills
      .slice(0, buffs)
      .map((skillId) => ({ skillId, level })),
  };
  return hero;
}

function learnable(hero: HeroState): number {
  return levelUpCandidates(hero, anySkill).filter(
    (option) => option.kind === "learn",
  ).length;
}

describe("level-up", () => {
  test("follows the xpToNext curve", () => {
    expect([1, 2, 10].map(xpToNext)).toEqual([56, 81, 465]);
  });

  test("stops offering skills at 4 active and 2 buff slots", () => {
    expect(learnable(heroWith(3, 2, 1))).toBeGreaterThan(0);
    expect(learnable(heroWith(4, 1, 1))).toBeGreaterThan(0);
    expect(learnable(heroWith(4, 2, 1))).toBe(0);
  });

  test("stops upgrading at skill level 6", () => {
    expect(levelUpCandidates(heroWith(4, 2, 6), anySkill)).toEqual([]);
  });

  test("asks for one of two variants when a skill reaches level 4", () => {
    const hero = heroWith(1, 0, 3);
    const upgrade = {
      kind: "upgrade",
      skillId: hero.activeSkills[0]!.skillId,
      toLevel: 4,
    } as const;
    expect(() => applyLevelUp(hero, upgrade)).toThrow("variant");

    const variants = variantChoicesFor(hero, upgrade)!;
    expect(variants).toHaveLength(2);
    const picked = applyLevelUp(hero, variants[1]!);
    expect(picked.activeSkills[0]).toMatchObject({
      level: 4,
      variantId: `${upgrade.skillId}-b`,
    });
    const next = applyLevelUp(picked, { ...upgrade, toLevel: 5 });
    expect(next.activeSkills[0]).toMatchObject({
      level: 5,
      variantId: `${upgrade.skillId}-b`,
    });
  });

  test("rolls three distinct offers that repeat for the same seed", () => {
    const roll = (seed: number) => {
      const rng = createRng(seedRngState(seed, "loot"));
      return Array.from({ length: 5 }, () =>
        rollLevelUpOptions(heroWith(2, 1, 2), anySkill, rng),
      );
    };
    expect(roll(7)).toEqual(roll(7));
    expect(roll(7)).not.toEqual(roll(8));
    for (const options of roll(7)) {
      expect(new Set(options.map((o) => JSON.stringify(o))).size).toBe(3);
    }
  });
});
