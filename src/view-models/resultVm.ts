import type { SectId, SkillId } from "../contracts/skills.ts";
import type { Run } from "../sim/run.ts";
import {
  SECT_NAMES,
  hostileName,
  skillName,
  variantSpec,
  zoneName,
} from "./labels.ts";

export interface BuildLineVm {
  readonly name: string;
  readonly level: number;
  readonly buff: boolean;
}

export interface PauseVm {
  readonly stage: number;
  readonly stageCount: number;
  readonly zone: string;
  readonly sectName: string;
  readonly build: readonly BuildLineVm[];
}

export interface DamageLineVm {
  readonly name: string;
  readonly damage: number;
  readonly share: number;
  readonly dps: number;
}

export interface ResultVm extends PauseVm {
  readonly victory: boolean;
  readonly level: number;
  readonly gold: number;
  readonly killedBy: string | null;
  readonly damage: readonly DamageLineVm[];
  readonly stages: readonly { wave: number; seconds: number }[];
}

export function buildLines(sectId: SectId, run: Run): BuildLineVm[] {
  if (run.hero.sectId !== sectId) return [];
  return [
    ...run.hero.activeSkills.map((skill) => ({
      name: skill.variantId
        ? (variantSpec(skill.variantId)?.variant.name ?? skill.variantId)
        : skillName(skill.skillId),
      level: skill.level,
      buff: false,
    })),
    ...run.hero.buffSkills.map((skill) => ({
      name: skillName(skill.skillId),
      level: skill.level,
      buff: true,
    })),
  ];
}

export function pauseVm(run: Run): PauseVm {
  const { sectId } = run.hero;
  return {
    stage: run.wave,
    stageCount: run.waveCount,
    zone: zoneName(run.wave),
    sectName: SECT_NAMES[sectId],
    build: buildLines(sectId, run),
  };
}

function damageLines(run: Run): DamageLineVm[] {
  const totals = new Map<SkillId, number>();
  let seconds = 0;
  for (const result of run.waveResults) {
    seconds += result.clearSeconds;
    for (const [skillId, amount] of Object.entries(result.damageBySkill)) {
      const id = skillId as SkillId;
      totals.set(id, (totals.get(id) ?? 0) + amount);
    }
  }
  const total = [...totals.values()].reduce((sum, value) => sum + value, 0);
  return [...totals]
    .sort((a, b) => b[1] - a[1])
    .map(([skillId, damage]) => ({
      name: skillName(skillId),
      damage: Math.round(damage),
      share: total > 0 ? damage / total : 0,
      dps: seconds > 0 ? Math.round(damage / seconds) : 0,
    }));
}

export function resultVm(run: Run): ResultVm {
  return {
    ...pauseVm(run),
    victory: run.phase === "victory",
    level: run.hero.level,
    gold: Math.floor(run.goldHeld),
    killedBy: run.defeatedBy === null ? null : hostileName(run.defeatedBy),
    damage: damageLines(run),
    stages: run.waveResults.map((result) => ({
      wave: result.wave,
      seconds: Math.round(result.clearSeconds),
    })),
  };
}
