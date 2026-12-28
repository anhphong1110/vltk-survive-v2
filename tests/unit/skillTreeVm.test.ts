import { describe, expect, test } from "vitest";
import {
  SKILL_TIER_UNLOCK_POINTS,
  skillVariantId,
  type HeroState,
  type LearnedActiveSkill,
  type SkillId,
  type SkillLevel,
} from "../../src/contracts/index.ts";
import { SKILL_TREES } from "../../src/data/skills/skillTree.ts";
import {
  branchPoints,
  investSkillPoint,
  swapSkillSlot,
} from "../../src/rules/skillTree.ts";
import {
  keyCommand,
  runSkillCommand,
  type SkillFocusZone,
  type SkillNavPort,
} from "../../src/view-models/journey/skillTreeKeys.ts";
import {
  initialSkillTreeState,
  skillTreeReducer,
  type SkillTreeEvent,
  type SkillTreeState,
} from "../../src/view-models/journey/skillTreeState.ts";
import {
  skillTreeVm,
  type SkillTreeVm,
} from "../../src/view-models/journey/skillTreeVm.ts";
import { runState } from "./runState.fixtures.ts";

const TREE = SKILL_TREES.huyenLoi;
const ACTIVES = TREE.filter((node) => node.kind === "active").map(
  (node) => node.skillId,
);

function active(
  skillId: SkillId,
  level: SkillLevel = 1,
  variantId: LearnedActiveSkill["variantId"] = null,
): LearnedActiveSkill {
  return { skillId, level, variantId } as LearnedActiveSkill;
}

function hero(overrides: Partial<HeroState> = {}): HeroState {
  return {
    ...runState().hero,
    activeSkills: [],
    unspentSkillPoints: 2,
    ...overrides,
  };
}

function vmOf(state: HeroState): SkillTreeVm {
  return skillTreeVm({
    hero: state,
    phase: "shop",
    inventory: runState(),
    isSkillAvailable: () => true,
  });
}

function nodeOf(vm: SkillTreeVm, skillId: SkillId) {
  return vm.branches
    .flatMap((branch) => branch.nodes)
    .find((node) => node.skillId === skillId)!;
}

describe("skill tree view-model", () => {
  test("lays out branches and tiers from the canonical tree", () => {
    const vm = vmOf(hero({ activeSkills: [active("lienLoi", 3)] }));

    expect(vm.branches.map((branch) => branch.name)).toEqual([
      "Độc Tôn",
      "Thiên Quân",
      "Hộ Pháp",
    ]);
    for (const branch of vm.branches) {
      expect(branch.nodes.map((node) => node.skillId)).toEqual(
        TREE.filter((node) => node.branch === branch.id).map(
          (node) => node.skillId,
        ),
      );
    }
    expect(vm.branches[0]!.points).toBe(3);
    expect(vm.tiers.map((tier) => tier.threshold)).toEqual([0, 3, 6, 10]);
    expect(vm.returnLabel).toBe("Quay lại Tiệm");
  });

  test.each([0, 2, 3, 5, 6, 9, 10])(
    "unlocks tiers by %i points in the branch",
    (points) => {
      const [first, second] = TREE.filter((node) => node.branch === "docTon");
      const skills: LearnedActiveSkill[] = [];
      if (points > 0) {
        skills.push(active(first!.skillId, Math.min(points, 6) as SkillLevel));
      }
      if (points > 6) {
        skills.push(active(second!.skillId, (points - 6) as SkillLevel));
      }
      const vm = vmOf(hero({ activeSkills: skills }));

      for (const node of vm.branches[0]!.nodes) {
        const threshold = SKILL_TIER_UNLOCK_POINTS[node.tier];
        if (node.level > 0) continue;
        expect(node.state === "locked").toBe(points < threshold);
        if (points < threshold) {
          expect(node.lockReason).toContain(`Cần ${threshold}đ nhánh Độc Tôn`);
          expect(node.lockProgress).toBe(`${points}/${threshold}đ`);
        }
      }
    },
  );

  test("distinguishes node states and active from buff", () => {
    const [starter, other] = ACTIVES;
    const state = hero({
      activeSkills: [active(starter!, 6), active(other!, 2)],
    });
    const vm = vmOf(state);
    const broke = vmOf({ ...state, unspentSkillPoints: 0 });

    expect(nodeOf(vm, starter!).state).toBe("maxed");
    expect(nodeOf(vm, other!).state).toBe("upgradeable");
    expect(nodeOf(broke, other!).state).toBe("equipped");
    const states = new Set(
      vm.branches.flatMap((branch) => branch.nodes).map((node) => node.state),
    );
    expect(states).toContain("unlockable");
    expect(states).toContain("locked");
    const buff = TREE.find((node) => node.kind === "buff")!;
    expect(nodeOf(vm, buff.skillId).label).toContain("chiêu buff");
    expect(nodeOf(vm, starter!).label).toContain("chiêu chủ động");
  });

  test("explains a learned skill sitting above its tier", () => {
    const deep = TREE.find(
      (node) => node.branch === "docTon" && node.tier === 3,
    )!;
    const vm = vmOf(hero({ activeSkills: [active(deep.skillId)] }));
    const node = nodeOf(vm, deep.skillId);

    expect(node.state).toBe("locked");
    expect(node.canInvest).toBe(false);
    expect(node.lockReason).toContain("Đã học từ trước");
    expect(node.lockReason).toContain("Cần 6đ nhánh Độc Tôn");
  });

  test("offers two variants only for an active going from 3 to 4", () => {
    const buff = TREE.find((node) => node.kind === "buff" && node.tier === 1);
    const starter = ACTIVES[0]!;
    const vm = vmOf(
      hero({
        activeSkills: [active(starter, 3)],
        buffSkills: buff
          ? [{ skillId: buff.skillId as never, level: 3 }]
          : [],
      }),
    );

    const detail = vm.details.get(starter)!;
    expect(detail.variants.map((variant) => variant.letter)).toEqual([
      "A",
      "B",
    ]);
    expect(detail.variants.every((v) => v.details.length > 0)).toBe(true);
    expect(nodeOf(vm, starter).variantReady).toBe(true);
    for (const node of TREE.filter((entry) => entry.kind === "buff")) {
      expect(vm.details.get(node.skillId)!.variants).toEqual([]);
    }
  });

  test("previews the next level and where a new skill will go", () => {
    const [starter, ...others] = ACTIVES;
    const upgrading = vmOf(hero({ activeSkills: [active(starter!)] }));
    expect(upgrading.details.get(starter!)!.heading).toBe("Cấp 1 → Cấp 2");
    expect(
      upgrading.details.get(starter!)!.lines.some((l) => l.text.includes("→")),
    ).toBe(true);

    const full = vmOf(
      hero({
        activeSkills: [starter!, ...others.slice(0, 3)].map((id) => active(id)),
      }),
    );
    expect(full.details.get(others[3]!)!.learnNotice).toContain("Dự bị");
  });

  test.each([
    [7, null],
    [8, "Gợi ý: chưa có chiêu nào Cấp 3"],
    [12, "Gợi ý: chưa mở nhánh Lv4"],
  ])("shows soft guidance at level %i", (level, expected) => {
    const vm = vmOf(hero({ level, activeSkills: [active(ACTIVES[0]!)] }));
    if (expected === null) expect(vm.guidance).toBeNull();
    else expect(vm.guidance).toContain(expected);
  });

  test("keeps level and variant when a reserve skill is swapped in", () => {
    const [a, b, c, d, spare] = ACTIVES;
    const variant = skillVariantId(spare as never, "b");
    const state = hero({
      activeSkills: [a!, b!, c!, d!].map((id) => active(id)),
      reserveActiveSkills: [active(spare!, 4, variant)],
    });
    const vm = vmOf(state);
    expect(vm.slots.map((slot) => slot.key)).toEqual([
      "1",
      "2",
      "3",
      "4",
      "Q",
      "E",
    ]);
    expect(vm.reserve).toMatchObject([
      { skillId: spare, level: 4, variant: "B" },
    ]);

    const after = vmOf(swapSkillSlot(state, spare!, 1));
    expect(after.slots[1]!.skill).toMatchObject({
      skillId: spare,
      level: 4,
      variant: "B",
    });
    expect(after.reserve).toMatchObject([{ skillId: b, level: 1 }]);
    expect(branchPoints(state, "docTon")).toBe(
      branchPoints(swapSkillSlot(state, spare!, 1), "docTon"),
    );
  });

  test("reflects an invested point", () => {
    const state = investSkillPoint(hero(), ACTIVES[0]!);
    const vm = vmOf(state);
    expect(vm.points).toBe(1);
    expect(nodeOf(vm, ACTIVES[0]!)).toMatchObject({ level: 1, slot: "1" });
  });
});

function harness(state: HeroState, zone: SkillFocusZone = "node") {
  const vm = vmOf(state);
  let current: SkillTreeState = initialSkillTreeState(vm);
  const calls: string[] = [];
  const room = { detail: false };
  const port: SkillNavPort = {
    zone: () => zone,
    jumpRegion: (step) => calls.push(`jump ${step}`),
    stepInRegion: (step) => calls.push(`step ${step}`),
    scrollDetail: (step) => {
      if (!room.detail) return false;
      calls.push(`scroll ${step}`);
      return true;
    },
    leaveGridUpward: () => calls.push("up"),
  };
  const send = (event: SkillTreeEvent) => {
    current = skillTreeReducer(current, event);
  };
  return {
    vm,
    calls,
    room,
    send,
    state: () => current,
    run: (command: Parameters<typeof runSkillCommand>[0]) =>
      runSkillCommand(command, { vm, state: current, send, port }),
  };
}

describe("skill tree keyboard and gamepad navigation", () => {
  test("maps keys to commands", () => {
    expect(keyCommand("ArrowLeft", false)).toBe("left");
    expect(keyCommand("KeyS", false)).toBe("down");
    expect(keyCommand("Tab", true)).toBe("prev");
    expect(keyCommand("Escape", false)).toBe("back");
    expect(keyCommand("Enter", false)).toBeNull();
  });

  test("moves around the grid and jumps between regions", () => {
    const tree = harness(hero({ activeSkills: [active("lienLoi")] }));
    const [first, second] = tree.vm.branches;
    expect(tree.state().selected).toBe(first!.nodes[0]!.skillId);

    tree.run("right");
    expect(tree.state().selected).toBe(second!.nodes[0]!.skillId);
    tree.run("down");
    expect(tree.state().selected).toBe(second!.nodes[1]!.skillId);
    tree.run("up");
    tree.run("up");
    tree.run("next");
    expect(tree.calls).toEqual(["up", "jump 1"]);
  });

  test("unwinds one layer per back and lets the last one close", () => {
    const tree = harness(hero({ activeSkills: [active("lienLoi", 3)] }));
    expect(tree.run("back")).toBe(false);

    tree.send({ type: "select", skillId: "lienLoi", sheet: true });
    tree.send({ type: "arm", pending: { skillId: "lienLoi", key: "a" } });
    expect(tree.state().focus.target).toBe("cancel");
    expect(tree.run("back")).toBe(true);
    expect(tree.state()).toMatchObject({ pending: null, sheet: true });
    expect(tree.run("back")).toBe(true);
    expect(tree.state().sheet).toBe(false);
    expect(tree.run("back")).toBe(false);
  });

  test("scrolls the detail panel before moving between its buttons", () => {
    const tree = harness(hero({ activeSkills: [active("lienLoi")] }), "other");
    tree.room.detail = true;
    tree.run("down");
    tree.run("up");
    tree.run("right");
    tree.room.detail = false;
    tree.run("down");
    expect(tree.calls).toEqual(["scroll 1", "scroll -1", "step 1", "step 1"]);
  });

  test("closes the sheet in one step while a confirm is pending", () => {
    const tree = harness(hero({ activeSkills: [active("lienLoi", 3)] }));
    tree.send({ type: "select", skillId: "lienLoi", sheet: true });
    tree.send({ type: "arm", pending: { skillId: "lienLoi", key: "a" } });
    tree.send({ type: "closeSheet" });
    expect(tree.state()).toMatchObject({ pending: null, sheet: false });
  });

  test("starts a swap only for a reserve skill", () => {
    const [a, b, c, d, spare] = ACTIVES;
    const tree = harness(
      hero({
        activeSkills: [a!, b!, c!, d!].map((id) => active(id)),
        reserveActiveSkills: [active(spare!)],
      }),
    );
    tree.send({ type: "select", skillId: a!, sheet: false });
    expect(tree.run("swap")).toBe(false);

    tree.send({ type: "select", skillId: spare!, sheet: false });
    expect(tree.run("swap")).toBe(true);
    expect(tree.state().swap).toEqual({ skillId: spare, index: null });
    tree.run("right");
    expect(tree.calls).toEqual(["step 1"]);
  });
});
