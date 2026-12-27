import type { WaveResult } from "../../contracts/run.ts";
import type {
  SectId,
  SkillId,
  SkillVariantId,
} from "../../contracts/skills.ts";
import { elementVm, type ElementVm } from "../shared/gearLabels.ts";
import {
  SECT_NAMES,
  skillElement,
  skillName,
  skillSpec,
  variantSpec,
} from "../shared/labels.ts";

export type StageMark = "fastest" | "slowest" | "died" | null;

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

export function playedSeconds(results: readonly WaveResult[]): number {
  return results.reduce((sum, result) => sum + result.clearSeconds, 0);
}

export function stageTimes(results: readonly WaveResult[]): StageTimesVm {
  const times = results.flatMap((result) =>
    result.died ? [] : [result.clearSeconds],
  );
  const lowest = Math.min(...times);
  const highest = Math.max(...times);
  let fastestWave: number | null = null;
  let slowestWave: number | null = null;
  for (const { wave, clearSeconds, died } of results) {
    if (died) continue;
    if (fastestWave === null && clearSeconds === lowest) fastestWave = wave;
    if (slowestWave === null && clearSeconds === highest) slowestWave = wave;
  }
  const markOf = ({ wave, died }: WaveResult): StageMark => {
    if (died) return "died";
    if (fastestWave === slowestWave) return null;
    if (wave === fastestWave) return "fastest";
    return wave === slowestWave ? "slowest" : null;
  };
  const stages = results.map((result) => ({
    wave: result.wave,
    seconds: result.clearSeconds,
    time: durationText(result.clearSeconds),
    mark: markOf(result),
  }));
  return {
    total: durationText(playedSeconds(results)),
    fastest: stages.find((stage) => stage.wave === fastestWave) ?? null,
    slowest: stages.find((stage) => stage.wave === slowestWave) ?? null,
    stages,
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
