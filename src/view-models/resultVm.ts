import { GEAR_RARITIES } from "../contracts/gear.ts";
import type {
  LearnedActiveSkill,
  LearnedBuffSkill,
  SectId,
  SkillId,
} from "../contracts/skills.ts";
import type { Run } from "../sim/run.ts";
import { itemTile, type ItemTileVm } from "./itemVm.ts";
import {
  SECT_NAMES,
  hostileName,
  skillName,
  skillSpec,
  variantSpec,
  zoneName,
} from "./labels.ts";
import { skillDetails } from "./skillText.ts";

export interface BuildLineVm {
  readonly name: string;
  readonly level: number;
  readonly buff: boolean;
  readonly detail: string;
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
  readonly gear: readonly ItemTileVm[];
  readonly victory: boolean;
  readonly level: number;
  readonly gold: number;
  readonly killedBy: string | null;
  readonly damage: readonly DamageLineVm[];
  readonly stages: readonly { wave: number; seconds: number }[];
}

function buildLine(skill: LearnedActiveSkill | LearnedBuffSkill): BuildLineVm {
  const variantId = "variantId" in skill ? skill.variantId : null;
  const variantName = variantId
    ? (variantSpec(variantId)?.variant.name ?? variantId)
    : null;
  const spec = skillSpec(skill.skillId);
  return {
    name: variantName ?? skillName(skill.skillId),
    level: skill.level,
    buff: spec?.kind === "buff",
    detail: spec
      ? skillDetails(spec, skill.level, variantId ?? undefined)
          .map((line) => line.text)
          .join(" · ")
      : "",
  };
}

export function buildLines(sectId: SectId, run: Run): BuildLineVm[] {
  if (run.hero.sectId !== sectId) return [];
  return [...run.hero.activeSkills, ...run.hero.buffSkills].map(buildLine);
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

function rarityRank({ rarity }: ItemTileVm): number {
  return GEAR_RARITIES.indexOf(rarity.id);
}

function gearList(run: Run): ItemTileVm[] {
  return run.inventory.gear
    .map((item) => itemTile(item, run.inventory))
    .sort(
      (a, b) =>
        rarityRank(b) - rarityRank(a) ||
        Number(b.equipped) - Number(a.equipped),
    );
}

export function resultVm(run: Run): ResultVm {
  return {
    ...pauseVm(run),
    gear: gearList(run),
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
