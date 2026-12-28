import { describe, expect, test } from "vitest";
import {
  SECT_SPECS,
  SKILL_BRANCH_IDS,
  type HeroState,
  type LearnedActiveSkill,
  type RunPhase,
  type SectId,
  type SkillId,
  type SkillVariantKey,
} from "../../src/contracts/index.ts";
import { skillTagsOf } from "../../src/data/gear/manualDraw.ts";
import { MANUAL_SPECS } from "../../src/data/gear/manuals.ts";
import { ALL_SKILL_SPECS } from "../../src/data/skills/catalog.ts";
import { SKILL_TREES } from "../../src/data/skills/skillTree.ts";
import { resolveEvent } from "../../src/rules/events.ts";
import { eligibleManuals } from "../../src/rules/loot.ts";
import {
  branchPoints,
  canInvestSkill,
  investSkillPoint,
  isTierUnlocked,
  softGuidanceHint,
  starterFloorMultiplier,
  swapSkillSlot,
} from "../../src/rules/skillTree.ts";
import { investSkill, swapSkill } from "../../src/rules/skillTreeActions.ts";
import { clearWave, fight, newRun } from "./qa.harness.ts";
import { runState, SEED } from "./runState.fixtures.ts";

const SECTS: readonly SectId[] = ["huyenLoi", "lietHoa"];

function heroWith(overrides: Partial<HeroState> = {}): HeroState {
  return { ...runState().hero, unspentSkillPoints: 20, ...overrides };
}

type Step = readonly [SkillId, SkillVariantKey?];

function invest(hero: HeroState, ...steps: Step[]): HeroState {
  return steps.reduce(
    (next, [skillId, variant]) => investSkillPoint(next, skillId, variant),
    hero,
  );
}

function active(
  skillId: LearnedActiveSkill["skillId"],
  level: LearnedActiveSkill["level"] = 1,
): LearnedActiveSkill {
  return { skillId, level, variantId: null };
}

function fourActives(): HeroState {
  return heroWith({
    activeSkills: [
      active("lienLoi", 3),
      active("loiTrong"),
      active("loiKiemTran"),
      active("loiTruongTran"),
    ],
  });
}

describe("skill tree layout", () => {
  test.each(SECTS)("%s has 3 branches of 4 tiers", (sectId) => {
    const tree = SKILL_TREES[sectId];
    const sect = SECT_SPECS[sectId];

    expect(new Set(tree.map((node) => node.skillId))).toEqual(
      new Set([...sect.activeSkills, ...sect.buffSkills]),
    );
    expect(tree).toHaveLength(12);
    for (const branch of SKILL_BRANCH_IDS) {
      const column = tree.filter((node) => node.branch === branch);
      expect(column.map((node) => node.tier)).toEqual([1, 2, 3, 4]);
    }
    const guard = tree.filter((node) => node.branch === "hoPhap");
    expect(guard.map((node) => node.kind).slice(0, 2)).toEqual([
      "active",
      "buff",
    ]);
  });
});

describe("investing points", () => {
  test("opens tiers at 3, 6 and 10 points of the same branch", () => {
    const start = heroWith({ unspentSkillPoints: 10 });
    expect(branchPoints(start, "docTon")).toBe(1);
    expect(canInvestSkill(start, "loiTruongTran")).toBe(false);

    const tier2 = invest(start, ["lienLoi"], ["lienLoi"]);
    expect(isTierUnlocked(tier2, 2, "docTon")).toBe(true);
    expect(isTierUnlocked(tier2, 3, "docTon")).toBe(false);
    expect(isTierUnlocked(tier2, 2, "thienQuan")).toBe(false);
    expect(canInvestSkill(tier2, "tranPhu")).toBe(false);

    const tier3 = invest(
      tier2,
      ["lienLoi", "a"],
      ["loiTruongTran"],
      ["loiTruongTran"],
    );
    expect(isTierUnlocked(tier3, 3, "docTon")).toBe(true);
    expect(canInvestSkill(tier3, "danLoiQuyNguyen")).toBe(false);

    const tier4 = invest(
      tier3,
      ["thienTeTanLoi"],
      ["thienTeTanLoi"],
      ["thienTeTanLoi"],
      ["loiTruongTran"],
    );
    expect(branchPoints(tier4, "docTon")).toBe(10);
    expect(isTierUnlocked(tier4, 4, "docTon")).toBe(true);
    expect(canInvestSkill(tier4, "danLoiQuyNguyen")).toBe(true);
  });

  test("needs an A/B variant exactly when an active reaches level 4", () => {
    const hero = heroWith({
      activeSkills: [active("lienLoi", 3)],
      buffSkills: [{ skillId: "hoTheLoiCuong", level: 3 }],
      reserveActiveSkills: [active("loiKiemTran", 3)],
    });

    expect(canInvestSkill(hero, "lienLoi")).toBe(false);
    expect(canInvestSkill(hero, "hoTheLoiCuong", "a")).toBe(false);
    expect(canInvestSkill(hero, "hoTheLoiCuong")).toBe(true);
    expect(canInvestSkill(hero, "loiTrong", "a")).toBe(false);

    const picked = invest(hero, ["lienLoi", "b"], ["loiKiemTran", "a"]);
    expect(picked.activeSkills[0]).toEqual({
      skillId: "lienLoi",
      level: 4,
      variantId: "lienLoi-b",
    });
    expect(picked.reserveActiveSkills?.[0]?.variantId).toBe("loiKiemTran-a");
    expect(canInvestSkill(picked, "lienLoi", "a")).toBe(false);
    expect(invest(picked, ["lienLoi"]).activeSkills[0]).toMatchObject({
      level: 5,
      variantId: "lienLoi-b",
    });
  });

  test("refuses empty pools, other sects and maxed skills", () => {
    const maxed = heroWith({ activeSkills: [active("lienLoi", 6)] });

    expect(canInvestSkill(maxed, "lienLoi")).toBe(false);
    expect(canInvestSkill(heroWith(), "hoaTienLienChau")).toBe(false);
    expect(
      canInvestSkill(heroWith({ unspentSkillPoints: 0 }), "lienLoi"),
    ).toBe(false);
  });

  test("equips into free slots and banks the rest in reserve", () => {
    const buffed = invest(
      heroWith({ activeSkills: [active("lienLoi")] }),
      ["loiTrong"],
      ["loiKiemTran"],
    );
    expect(buffed.activeSkills.map((skill) => skill.skillId)).toEqual([
      "lienLoi",
      "loiTrong",
      "loiKiemTran",
    ]);
    expect(buffed.unspentSkillPoints).toBe(18);

    const full = heroWith({
      activeSkills: [active("lienLoi", 6), active("loiTruongTran", 4)],
      buffSkills: [
        { skillId: "hoTheLoiCuong", level: 1 },
        { skillId: "banThachLoiGiap", level: 1 },
      ],
    });
    expect(invest(full, ["danLoiQuyNguyen"]).reserveBuffSkills).toEqual([
      { skillId: "danLoiQuyNguyen", level: 1 },
    ]);
    const extra = invest(
      fourActives(),
      ["lienLoi", "a"],
      ["loiTruongTran"],
      ["thienTeTanLoi"],
    );
    expect(extra.activeSkills).toHaveLength(4);
    expect(extra.reserveActiveSkills).toEqual([active("thienTeTanLoi")]);
  });

  test("swaps a reserve skill in while keeping levels and variants", () => {
    const hero = heroWith({
      activeSkills: [
        { skillId: "lienLoi", level: 5, variantId: "lienLoi-a" },
        active("loiTrong", 2),
      ],
      reserveActiveSkills: [active("loiKiemTran", 3)],
    });
    const next = swapSkillSlot(hero, "loiKiemTran", 0);

    expect(next.activeSkills[0]).toEqual(active("loiKiemTran", 3));
    expect(next.reserveActiveSkills).toEqual([hero.activeSkills[0]]);
    expect(() => swapSkillSlot(hero, "loiKiemTran", 2)).toThrow(RangeError);
    expect(() => swapSkillSlot(hero, "hoTheLoiCuong", 0)).toThrow(RangeError);
  });
});

describe("intermission only", () => {
  const reserved = heroWith({
    activeSkills: [active("lienLoi")],
    reserveActiveSkills: [active("loiTrong")],
  });

  test.each<RunPhase>(["pathMap", "shop", "forge"])(
    "allows spending and swapping in %s",
    (phase) => {
      const state = runState({ phase, hero: reserved });

      expect(investSkill(state, "lienLoi").ok).toBe(true);
      expect(swapSkill(state, "loiTrong", 0).ok).toBe(true);
    },
  );

  test.each<RunPhase>(["combat", "event", "rest", "victory", "gameOver"])(
    "keeps points and slots frozen in %s",
    (phase) => {
      const state = runState({ phase, hero: reserved });
      const refused = { ok: false, reason: "wrongPhase" };

      expect(investSkill(state, "lienLoi")).toMatchObject(refused);
      expect(swapSkill(state, "loiTrong", 0)).toMatchObject(refused);
    },
  );

  test("guards the run commands during combat", () => {
    const run = newRun(SEED, "huyenLoi");

    expect(run.investSkill("lienLoi")).toMatchObject({ reason: "wrongPhase" });
    expect(run.swapSkillSlot("loiTrong", 0)).toMatchObject({
      reason: "wrongPhase",
    });
  });
});

describe("point banking", () => {
  test("banks event levels as unspent points", () => {
    const before = runState({
      phase: "event",
      wave: 12,
      eventOffer: { eventId: "anSiTruyenCong", optionCount: 2 },
    });
    const { state } = resolveEvent(before, 0, {
      maxHp: 200,
      canLevelUp: true,
    });
    const gained = state.hero.level - before.hero.level;

    expect(gained).toBeGreaterThan(0);
    expect(state.hero.unspentSkillPoints).toBe(gained);
    expect(state.phase).not.toBe("levelUp");
    expect(state.hero.activeSkills).toEqual(before.hero.activeSkills);
  });
  test("banks combat levels and the XP floor without interrupting", () => {
    const run = newRun(SEED, "huyenLoi");
    for (let slice = 0; slice < 100 && run.hero.level === 1; slice += 1) {
      fight(run, 30);
    }
    expect(run.hero.level).toBeGreaterThan(1);
    expect(run.phase).toBe("combat");
    expect(run.hero.unspentSkillPoints).toBe(run.hero.level - 1);

    clearWave(run);
    expect(run.phase).not.toBe("levelUp");
    expect(run.hero.unspentSkillPoints).toBe(run.hero.level - 1);
  });
});

describe("anti-misbuild safeguards", () => {
  test("lifts an unfocused starter by 3% a level up to 30%", () => {
    const floor = (level: number) =>
      starterFloorMultiplier(heroWith({ level }), "lienLoi");

    expect(floor(1)).toBe(1);
    expect(floor(5)).toBeCloseTo(1.12);
    expect(floor(11)).toBeCloseTo(1.3);
    expect(floor(30)).toBeCloseTo(1.3);
    expect(starterFloorMultiplier(heroWith({ level: 9 }), "loiTrong")).toBe(1);
  });

  test("drops the floor once the build is focused", () => {
    const levelled = heroWith({
      level: 9,
      activeSkills: [active("lienLoi", 4)],
    });
    const variant = heroWith({
      level: 9,
      activeSkills: [active("lienLoi")],
      reserveActiveSkills: [
        { skillId: "loiTrong", level: 4, variantId: "loiTrong-a" },
      ],
    });

    expect(starterFloorMultiplier(levelled, "lienLoi")).toBe(1);
    expect(starterFloorMultiplier(variant, "lienLoi")).toBe(1);
  });

  test("hints at level 8 without focus and level 12 without a variant", () => {
    const spread = (level: number) => heroWith({ level });
    const focused = (level: number) =>
      heroWith({ level, activeSkills: [active("lienLoi", 3)] });
    const varied = heroWith({
      level: 12,
      activeSkills: [
        { skillId: "lienLoi", level: 4, variantId: "lienLoi-a" },
      ],
    });

    expect(softGuidanceHint(spread(7))).toBeNull();
    expect(softGuidanceHint(spread(8))).toBe("focusOneSkill");
    expect(softGuidanceHint(focused(8))).toBeNull();
    expect(softGuidanceHint(focused(12))).toBe("unlockVariant");
    expect(softGuidanceHint(varied)).toBeNull();
  });
});

describe("manual draw", () => {
  const tagsOf = (skillId: SkillId) =>
    skillTagsOf(ALL_SKILL_SPECS.filter((spec) => spec.id === skillId), []);

  test("matches only the equipped skills' tags", () => {
    const starterTags = tagsOf("lienLoi");
    const [skillId, manual] = SECT_SPECS.huyenLoi.activeSkills
      .flatMap((id) =>
        MANUAL_SPECS.filter(
          (spec) =>
            spec.requiredTags.length > 0 &&
            spec.requiredTags.every((tag) => !starterTags.has(tag)) &&
            spec.requiredTags.some((tag) => tagsOf(id).has(tag)),
        ).map((spec) => [id, spec] as const),
      )[0]!;
    const drawable = (hero: Partial<HeroState>) =>
      eligibleManuals(runState({ hero: heroWith(hero) })).map(
        (spec) => spec.id,
      );
    const starter = [active("lienLoi")];

    expect(
      drawable({
        activeSkills: starter,
        reserveActiveSkills: [active(skillId)],
      }),
    ).not.toContain(manual.id);
    expect(
      drawable({ activeSkills: [...starter, active(skillId)] }),
    ).toContain(manual.id);
  });

  test("draws nothing once every matching manual is owned", () => {
    const hero = heroWith({
      activeSkills: SECT_SPECS.huyenLoi.activeSkills
        .slice(0, 4)
        .map((skillId) => active(skillId)),
      buffSkills: SECT_SPECS.huyenLoi.buffSkills
        .slice(0, 2)
        .map((skillId) => ({ skillId, level: 1 })),
    });
    const matching = eligibleManuals(runState({ hero })).map((spec) => spec.id);

    expect(matching.length).toBeGreaterThan(0);
    expect(matching.length).toBeLessThan(MANUAL_SPECS.length);
    expect(
      eligibleManuals(runState({ hero, manualIds: matching })),
    ).toEqual([]);
  });
});
