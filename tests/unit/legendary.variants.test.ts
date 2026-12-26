import { describe, expect, it } from "vitest";
import type {
  LegendaryEffectId,
  SkillVariantId,
} from "../../src/contracts/index.ts";
import type { ActiveSkillId } from "../../src/contracts/index.ts";
import {
  createGearArena,
  seconds,
  triggersIn,
} from "./legendary.harness.ts";

function variant(skillId: ActiveSkillId, variantId: SkillVariantId) {
  return { skillId, level: 4, variantId } as const;
}

function cast(
  legendary: LegendaryEffectId,
  skillId: ActiveSkillId,
  variantId: SkillVariantId,
) {
  const arena = createGearArena({
    legendaries: [legendary],
    actives: [variant(skillId, variantId)],
  });
  const bar = arena.rt.skillBar.active[0]!;
  bar.cooldownSeconds = 999;
  arena.spawn(80, 0);
  arena.run(seconds(1.3));
  bar.cooldownSeconds = 0;
  const events = arena.run(1);
  bar.cooldownSeconds = 999;
  return [...events, ...arena.run(seconds(4))];
}

describe("legendaries with Lv4 variants", () => {
  it.each([
    ["loiTrong", "loiTrong-a"],
    ["lietDiaChan", "lietDiaChan-b"],
  ] as const)("lets canLongVan follow the multi-hit %s", (skill, chosen) => {
    const events = cast("canLongVan", skill, chosen);
    expect(triggersIn(events, "canLongVan")).toHaveLength(1);
  });

  it.each([
    ["thienTeTanLoi", "thienTeTanLoi-a"],
    ["tranPhu", "tranPhu-b"],
  ] as const)("explodes voAnhQuan once per %s cast", (skill, chosen) => {
    const events = cast("voAnhQuan", skill, chosen);
    expect(triggersIn(events, "voAnhQuan")).toHaveLength(1);
  });
});
