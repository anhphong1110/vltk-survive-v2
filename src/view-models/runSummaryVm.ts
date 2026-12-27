import type { StageElapsed, WaveResult } from "../contracts/run.ts";
import type {
  SectId,
  SkillId,
  SkillVariantId,
} from "../contracts/skills.ts";
import { elementVm, type ElementVm } from "./gearLabels.ts";
import {
  SECT_NAMES,
  skillElement,
  skillName,
  skillSpec,
  variantSpec,
} from "./labels.ts";

export type StageMark = "fastest" | "slowest" | "defeated" | null;

export interface StageTimeVm {
  readonly wave: number;
  readonly seconds: number;
  readonly time: string;
  readonly mark: StageMark;
}

export interface StageTimesVm {
  readonly total: string;
  readonly fastest: StageTimeVm | null;
  readonly slowest: StageTimeVm | null;
  readonly stages: readonly StageTimeVm[];
}

export interface SkillCardVm {
  readonly skillId: SkillId;
  readonly name: string;
  readonly variant: string | null;
  readonly level: number;
  readonly buff: boolean;
  readonly element: ElementVm;
}

export function sectName(sectId: SectId): string {
  return SECT_NAMES[sectId];
}

export function durationText(seconds: number): string {
  const whole = Math.round(seconds);
  const minutes = Math.floor(whole / 60);
  return `${minutes}:${String(whole % 60).padStart(2, "0")}`;
}

export function clearedSeconds(results: readonly WaveResult[]): number {
  return results.reduce((sum, result) => sum + result.clearSeconds, 0);
}

function stageTime(
  { wave, seconds }: StageElapsed,
  mark: StageMark,
): StageTimeVm {
  return { wave, seconds, time: durationText(seconds), mark };
}

export function stageTimes(
  results: readonly WaveResult[],
  defeated: StageElapsed | null = null,
): StageTimesVm {
  const times = results.map((result) => result.clearSeconds);
  const lowest = times.indexOf(Math.min(...times));
  const highest = times.indexOf(Math.max(...times));
  const markOf = (index: number): StageMark => {
    if (lowest === highest) return null;
    if (index === lowest) return "fastest";
    return index === highest ? "slowest" : null;
  };
  const cleared = results.map((result, index) =>
    stageTime(
      { wave: result.wave, seconds: result.clearSeconds },
      markOf(index),
    ),
  );
  return {
    total: durationText(clearedSeconds(results) + (defeated?.seconds ?? 0)),
    fastest: cleared[lowest] ?? null,
    slowest: cleared[highest] ?? null,
    stages: defeated
      ? [...cleared, stageTime(defeated, "defeated")]
      : cleared,
  };
}

export function damageBySkill(
  results: readonly Pick<WaveResult, "damageBySkill">[],
): Map<SkillId, number> {
  const totals = new Map<SkillId, number>();
  for (const { damageBySkill: bySkill } of results) {
    for (const [key, amount] of Object.entries(bySkill)) {
      const skillId = key as SkillId;
      totals.set(skillId, (totals.get(skillId) ?? 0) + amount);
    }
  }
  return totals;
}

export function skillCard(
  skillId: SkillId,
  level: number,
  variantId: SkillVariantId | null = null,
): SkillCardVm {
  const variant = variantId ? variantSpec(variantId)?.variant.name : null;
  return {
    skillId,
    name: skillName(skillId),
    variant: variant ?? null,
    level,
    buff: skillSpec(skillId)?.kind === "buff",
    element: elementVm(skillElement(skillId)),
  };
}
