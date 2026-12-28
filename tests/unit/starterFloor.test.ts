import { describe, expect, test } from "vitest";
import {
  SECT_SPECS,
  type LearnedActiveSkill,
  type SectId,
} from "../../src/contracts/index.ts";
import { createGearArena, hitsIn, seconds } from "./legendary.harness.ts";

const SECTS: readonly SectId[] = ["huyenLoi", "lietHoa"];

function firstHit(
  sectId: SectId,
  heroLevel: number,
  actives: readonly LearnedActiveSkill[],
): number {
  const arena = createGearArena({
    ...(sectId === "lietHoa" && { school: sectId }),
    heroLevel,
    actives,
  });
  for (const other of arena.rt.skillBar.active.slice(1)) {
    other.cooldownSeconds = 999;
  }
  const { hero } = arena.sim.snapshot;
  const { uid } = arena.spawn(hero.x + 60, hero.z);
  const [hit] = hitsIn(arena.run(seconds(3)), uid);
  return hit!.amount;
}

describe.each(SECTS)("%s starter floor in combat", (sectId) => {
  const [starterId, otherId] = SECT_SPECS[sectId].activeSkills;
  const starter: LearnedActiveSkill = {
    skillId: starterId!,
    level: 1,
    variantId: null,
  };

  test("boosts real casts of an unfocused level 1 starter", () => {
    const base = firstHit(sectId, 1, [starter]);

    expect(firstHit(sectId, 11, [starter])).toBeCloseTo(base * 1.3, 2);
  });

  test("turns off once the starter reaches level 4", () => {
    const levelled = { ...starter, level: 4 as const };
    const base = firstHit(sectId, 1, [levelled]);

    expect(firstHit(sectId, 11, [levelled])).toBeCloseTo(base, 2);
  });

  test("turns off once any active skill takes a variant", () => {
    const varied: LearnedActiveSkill = {
      skillId: otherId!,
      level: 4,
      variantId: `${otherId!}-a`,
    };
    const base = firstHit(sectId, 1, [starter, varied]);

    expect(firstHit(sectId, 11, [starter, varied])).toBeCloseTo(base, 2);
  });
});
