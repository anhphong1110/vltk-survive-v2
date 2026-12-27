import { GEAR_SLOTS } from "../../contracts/gear.ts";
import type { HeroState } from "../../contracts/hero.ts";
import type { LearnedActiveSkill, LearnedBuffSkill } from "../../contracts/skills.ts";
import type { HistorySave, RunHistoryEntry } from "../../contracts/storage.ts";
import { emptyInventory } from "../../sim/run/inventory.ts";
import { startingHero } from "../../sim/run/heroStart.ts";
import { itemDetail, type ItemDetailVm } from "../inventory/itemVm.ts";
import { skillSpec } from "../shared/labels.ts";
import {
  damageBySkill,
  sectName,
  skillCard,
  stageTimes,
  type SkillCardVm,
  type StageTimesVm,
} from "./runSummaryVm.ts";

export interface HistoryCardVm {
  readonly id: string;
  readonly victory: boolean;
  readonly sectName: string;
  readonly stage: number;
  readonly seed: number;
  readonly gear: readonly ItemDetailVm[];
  readonly skills: readonly SkillCardVm[];
  readonly times: StageTimesVm;
}

export interface HistoryVm {
  readonly runs: readonly HistoryCardVm[];
}

function historyHero(entry: RunHistoryEntry): HeroState {
  const skills = entry.skills ?? [];
  const isBuff = (skill: (typeof skills)[number]): boolean =>
    skillSpec(skill.skillId)?.kind === "buff";
  return {
    ...startingHero(entry.sectId),
    activeSkills: skills
      .filter((skill) => !isBuff(skill))
      .map((skill) => ({ variantId: null, ...skill })) as LearnedActiveSkill[],
    buffSkills: skills.filter(isBuff) as LearnedBuffSkill[],
  };
}

function wornGear(entry: RunHistoryEntry): ItemDetailVm[] {
  const inventory = {
    ...emptyInventory(),
    gear: entry.gear,
    equipped: entry.equipped,
    slotEnhance: entry.slotEnhance,
  };
  const context = {
    inventory,
    hero: historyHero(entry),
    wave: entry.waveReached,
  };
  return GEAR_SLOTS.flatMap((slot) =>
    entry.gear.filter((item) => item.instanceId === entry.equipped[slot]),
  ).map((item) => itemDetail(item, context));
}

function historySkills(entry: RunHistoryEntry): SkillCardVm[] {
  if (entry.skills !== undefined) {
    return entry.skills.map((skill) =>
      skillCard(skill.skillId, skill.level, skill.variantId ?? null),
    );
  }
  return [...damageBySkill(entry.waveResults).keys()].map((skillId) =>
    skillCard(skillId, 0),
  );
}

function historyCard(entry: RunHistoryEntry): HistoryCardVm {
  return {
    id: `${entry.finishedAtMs}-${entry.seed}`,
    victory: entry.victory,
    sectName: sectName(entry.sectId),
    stage: entry.waveReached,
    seed: entry.seed,
    gear: wornGear(entry),
    skills: historySkills(entry),
    times: stageTimes(entry.waveResults),
  };
}

export function historyVm({ runs }: HistorySave): HistoryVm {
  return {
    runs: [...runs]
      .sort((a, b) => b.finishedAtMs - a.finishedAtMs)
      .slice(0, 20)
      .map(historyCard),
  };
}

export function visibleRuns(
  vm: HistoryVm,
  victoryOnly: boolean,
): readonly HistoryCardVm[] {
  return victoryOnly ? vm.runs.filter((run) => run.victory) : vm.runs;
}
