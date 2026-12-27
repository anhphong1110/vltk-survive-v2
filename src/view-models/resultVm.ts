import { GEAR_RARITIES, type GearInstance } from "../contracts/gear.ts";
import type { RingStatusVm } from "./inventoryVm.ts";
import {
  DAMAGE_SOURCES,
  GOLD_SINKS,
  type DamageSource,
  type GoldSink,
} from "../contracts/run.ts";
import type {
  LearnedActiveSkill,
  LearnedBuffSkill,
  SectId,
} from "../contracts/skills.ts";
import { EVENT_SPECS_BY_ID } from "../data/events.ts";
import { MANUAL_SPECS } from "../data/gear/manuals.ts";
import { RELIC_SPECS } from "../data/gear/relics.ts";
import { routeSpecAfter } from "../data/routes.ts";
import type { Run } from "../sim/run.ts";
import { rarityVm, type RarityVm } from "./gearLabels.ts";
import { ringStatus } from "./inventoryVm.ts";
import { itemDetail, type ItemDetailVm } from "./itemVm.ts";
import {
  SECT_NAMES,
  hostileName,
  skillName,
  skillSpec,
  variantSpec,
  zoneName,
} from "./labels.ts";
import { contentEffectText, relicCard, type RelicCardVm } from "./relicText.ts";
import {
  clearedSeconds,
  damageBySkill,
  skillCard,
  stageTimes,
  type SkillCardVm,
  type StageTimesVm,
} from "./runSummaryVm.ts";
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

export interface DamageLineVm extends SkillCardVm {
  readonly damage: number;
  readonly share: number;
  readonly dps: number;
}

export interface SourceLineVm {
  readonly id: DamageSource;
  readonly label: string;
  readonly damage: number;
  readonly share: number;
}

export interface GoldVm {
  readonly held: number;
  readonly earned: number;
  readonly spent: number;
  readonly sinks: readonly {
    readonly id: GoldSink | "other";
    readonly label: string;
    readonly amount: number;
  }[];
}

export interface GearGroupVm {
  readonly rarity: RarityVm;
  readonly items: readonly ItemDetailVm[];
}

export interface ResultVm extends PauseVm {
  readonly victory: boolean;
  readonly level: number;
  readonly gold: GoldVm;
  readonly killedBy: string | null;
  readonly seed: number;
  readonly times: StageTimesVm;
  readonly damage: readonly DamageLineVm[];
  readonly damageTaken: readonly SourceLineVm[];
  readonly skills: readonly SkillCardVm[];
  readonly gearGroups: readonly GearGroupVm[];
  readonly ring: RingStatusVm;
  readonly manuals: readonly {
    readonly name: string;
    readonly effects: readonly string[];
  }[];
  readonly relic: RelicCardVm | null;
  readonly forks: readonly string[];
  readonly events: readonly string[];
  readonly summaryText: string;
}

const SOURCE_LABELS: Readonly<Record<DamageSource, string>> = {
  normal: "Quái thường",
  elite: "Tinh anh",
  affix: "Affix",
  boss: "Trùm",
};

const SINK_LABELS: Readonly<Record<GoldSink, string>> = {
  gear: "Trang bị",
  enhance: "Cường hóa",
  gem: "Ngọc",
  potion: "Đan Dược",
  reforge: "Tái luyện",
  event: "Biến cố",
};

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
  const { fatalWave } = run;
  const totals = damageBySkill(
    fatalWave ? [...run.waveResults, fatalWave] : run.waveResults,
  );
  const seconds =
    clearedSeconds(run.waveResults) + (fatalWave ? fatalWave.seconds : 0);
  const total = [...totals.values()].reduce((sum, value) => sum + value, 0);
  const levels = new Map(
    [...run.hero.activeSkills, ...run.hero.buffSkills].map((skill) => [
      skill.skillId,
      skill,
    ]),
  );
  return [...totals]
    .sort((a, b) => b[1] - a[1])
    .map(([skillId, damage]) => {
      const learned = levels.get(skillId);
      const variantId =
        learned && "variantId" in learned ? learned.variantId : null;
      return {
        ...skillCard(skillId, learned?.level ?? 0, variantId),
        damage: Math.round(damage),
        share: total > 0 ? damage / total : 0,
        dps: seconds > 0 ? Math.round(damage / seconds) : 0,
      };
    });
}

function sourceLines(run: Run): SourceLineVm[] {
  const waves = run.fatalWave
    ? [...run.waveResults, run.fatalWave]
    : run.waveResults;
  const totals = DAMAGE_SOURCES.map((id) =>
    waves.reduce(
      (sum, wave) => sum + (wave.damageTakenBySource?.[id] ?? 0),
      0,
    ),
  );
  const total = totals.reduce((sum, value) => sum + value, 0);
  return DAMAGE_SOURCES.map((id, index) => ({
    id,
    label: SOURCE_LABELS[id],
    damage: Math.round(totals[index]!),
    share: total > 0 ? totals[index]! / total : 0,
  }));
}

function goldVm(run: Run): GoldVm {
  const bySink = run.goldSpentBySink;
  const sinks: GoldVm["sinks"][number][] = GOLD_SINKS.map((id) => ({
    id,
    label: SINK_LABELS[id],
    amount: bySink[id],
  }));
  const untracked =
    run.goldSpent - sinks.reduce((sum, sink) => sum + sink.amount, 0);
  if (untracked > 0) {
    sinks.push({
      id: "other",
      label: "Không phân loại (ván lưu cũ)",
      amount: untracked,
    });
  }
  return {
    held: Math.floor(run.goldHeld),
    earned: Math.floor(run.goldEarned + (run.fatalWave?.goldEarned ?? 0)),
    spent: run.goldSpent,
    sinks,
  };
}

function gearGroups(run: Run): GearGroupVm[] {
  const { inventory, hero, wave } = run;
  const context = { inventory, hero, wave };
  const worn = (item: GearInstance): number =>
    Number(inventory.equipped[item.slot] === item.instanceId);
  return [...GEAR_RARITIES].reverse().map((rarity) => ({
    rarity: rarityVm(rarity),
    items: inventory.gear
      .filter((item) => item.rarity === rarity)
      .sort((a, b) => worn(b) - worn(a))
      .map((item) => itemDetail(item, context)),
  }));
}

function manualList(run: Run): ResultVm["manuals"] {
  return run.journey.manualIds.flatMap((manualId) => {
    const spec = MANUAL_SPECS.find((entry) => entry.id === manualId);
    return spec
      ? [{ name: spec.name, effects: spec.effects.map(contentEffectText) }]
      : [];
  });
}

function relicOf(run: Run): RelicCardVm | null {
  const { relicId } = run.state();
  const spec = RELIC_SPECS.find((entry) => entry.id === relicId);
  return spec ? relicCard(spec) : null;
}

function forkList(run: Run): string[] {
  return run.journey.routeChoices.flatMap(({ afterWave, branch }) => {
    const spec = routeSpecAfter(afterWave)?.branches.find(
      (entry) => entry.morphology === branch.morphology,
    );
    return spec ? [`Sau ải ${afterWave}: ${spec.name}`] : [];
  });
}

function summaryText(vm: Omit<ResultVm, "summaryText">): string {
  const skills = vm.skills
    .map((skill) => `${skill.variant ?? skill.name} ${skill.level}`)
    .join(", ");
  const gear = vm.gearGroups
    .flatMap((group) => group.items)
    .filter((item) => item.equipped)
    .map((item) => `${item.name} +${item.enhance}`)
    .join(", ");
  return [
    `${vm.victory ? "Thắng" : "Bại"} · ${vm.sectName} · Ải ${vm.stage}/${vm.stageCount} · Cấp ${vm.level} · ${vm.times.total}`,
    `Seed: ${vm.seed}`,
    `Chiêu: ${skills}`,
    `Trang bị: ${gear || "không"}`,
  ].join("\n");
}

export function resultVm(run: Run): ResultVm {
  const { activeSkills, buffSkills } = run.hero;
  const vm = {
    ...pauseVm(run),
    victory: run.phase === "victory",
    level: run.hero.level,
    gold: goldVm(run),
    killedBy: run.defeatedBy === null ? null : hostileName(run.defeatedBy),
    seed: run.seed,
    times: stageTimes(run.waveResults, run.fatalWave),
    damage: damageLines(run),
    damageTaken: sourceLines(run),
    skills: [
      ...activeSkills.map((skill) =>
        skillCard(skill.skillId, skill.level, skill.variantId),
      ),
      ...buffSkills.map((skill) => skillCard(skill.skillId, skill.level)),
    ],
    gearGroups: gearGroups(run),
    ring: ringStatus(run.inventory),
    manuals: manualList(run),
    relic: relicOf(run),
    forks: forkList(run),
    events: run.journey.seenEvents.map((id) => EVENT_SPECS_BY_ID[id].name),
  };
  return { ...vm, summaryText: summaryText(vm) };
}
