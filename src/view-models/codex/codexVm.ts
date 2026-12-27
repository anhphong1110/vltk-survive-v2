import type { CodexSave, HistorySave, MetaSave } from "../../contracts/storage.ts";
import { SECT_SPECS, SECTS } from "../../contracts/skills.ts";
import { EVENT_SPECS } from "../../data/events.ts";
import { ELITE_AFFIX_SPECS } from "../../data/enemies/affixes.ts";
import { GEAR_TEMPLATE_SPECS } from "../../data/gear/aggregate.ts";
import { RELIC_SPECS } from "../../data/gear/relics.ts";
import { GEAR_SET_SPECS } from "../../data/gear/sets.ts";
import { ALL_BOSSES, ALL_ENEMIES } from "../../data/roster.ts";
import type { BossSpec, EnemySpec, SkillSpec } from "../../data/schema.ts";
import type { RelicSpec } from "../../data/schema/progression.ts";
import { elementVm, type ElementVm } from "../shared/gearLabels.ts";
import { skillName, skillSpec, zoneName } from "../shared/labels.ts";
import { recordsVm, type RecordsVm } from "../report/recordsVm.ts";
import { relicCard } from "../shared/relicText.ts";
import { sectName } from "../report/runSummaryVm.ts";
import { skillDetails } from "../shared/skillText.ts";
import {
  legendaryInfo,
  setMilestones,
  templateDetail,
  type TemplateDetailVm,
} from "../inventory/templateVm.ts";

export const UNKNOWN_NAME = "???";

export type CodexTabId = "hostiles" | "gear" | "skills" | "events";

export interface CodexEntryVm {
  readonly id: string;
  readonly seen: boolean;
  readonly name: string;
  readonly subtitle: string;
  readonly lines: readonly string[];
  readonly elements: readonly ElementVm[];
  readonly template: TemplateDetailVm | null;
}

export interface CodexSectionVm {
  readonly title: string;
  readonly entries: readonly CodexEntryVm[];
}

export interface CodexTabVm {
  readonly id: CodexTabId;
  readonly label: string;
  readonly seen: number;
  readonly total: number;
  readonly sections: readonly CodexSectionVm[];
}

export interface CodexVm {
  readonly tabs: readonly CodexTabVm[];
  readonly seen: number;
  readonly total: number;
  readonly affixes: readonly {
    readonly name: string;
    readonly behavior: string;
  }[];
  readonly records: RecordsVm;
}

const ARCHETYPE_LABELS: Readonly<Record<EnemySpec["archetype"], string>> = {
  chaser: "Áp sát",
  charger: "Xung phong",
  ranged: "Bắn xa",
  caster: "Thi pháp",
  bomber: "Cảm tử",
  guardian: "Hộ vệ",
};

type EntryDetails = Partial<Omit<CodexEntryVm, "id" | "seen">> &
  Pick<CodexEntryVm, "name">;

function entry(id: string, seen: boolean, details: EntryDetails): CodexEntryVm {
  const shown = seen ? details : { name: UNKNOWN_NAME };
  return {
    id,
    seen,
    subtitle: "",
    lines: [],
    elements: [],
    template: null,
    ...shown,
  };
}

function enemyEntry(spec: EnemySpec, seen: boolean): CodexEntryVm {
  return entry(spec.id, seen, {
    name: spec.name,
    subtitle: `${zoneName(spec.firstWave)} · ${ARCHETYPE_LABELS[spec.archetype]}`,
    elements: [elementVm(spec.element)],
    lines: [spec.behavior],
  });
}

function bossEntry(spec: BossSpec, seen: boolean): CodexEntryVm {
  const elements = [...new Set(spec.phases.map((phase) => phase.element))];
  return entry(spec.id, seen, {
    name: spec.name,
    subtitle: `${zoneName(spec.wave)} · Trùm ải ${spec.wave}`,
    elements: elements.map(elementVm),
    lines: [`Giai đoạn: ${spec.phases.map((phase) => phase.name).join(" → ")}`],
  });
}

function hostileSections(known: ReadonlySet<string>): CodexSectionVm[] {
  return [
    {
      title: "Quái thường",
      entries: ALL_ENEMIES.map((spec) => enemyEntry(spec, known.has(spec.id))),
    },
    {
      title: "Trùm",
      entries: ALL_BOSSES.map((spec) => bossEntry(spec, known.has(spec.id))),
    },
  ];
}

function templateEntry(index: number, seen: boolean): CodexEntryVm {
  const spec = GEAR_TEMPLATE_SPECS[index]!;
  const template = seen ? templateDetail(spec, index) : null;
  return entry(spec.defId, seen, {
    name: spec.name,
    subtitle: template ? `${template.slotLabel} · ${template.rarityRange}` : "",
    template,
  });
}

function setEntries(known: ReadonlySet<string>): CodexEntryVm[] {
  return GEAR_SET_SPECS.map((set) =>
    entry(
      set.id,
      set.pieces.some((piece) => known.has(piece)),
      {
        name: set.name,
        lines: [
          `Món: ${set.pieces
            .map((piece) =>
              known.has(piece)
                ? GEAR_TEMPLATE_SPECS.find((spec) => spec.defId === piece)!.name
                : UNKNOWN_NAME,
            )
            .join(", ")}`,
          ...setMilestones(set.id)!.milestones,
        ],
      },
    ),
  );
}

function legendaryEntries(known: ReadonlySet<string>): CodexEntryVm[] {
  return GEAR_TEMPLATE_SPECS.flatMap((spec) => {
    const legendary = legendaryInfo(spec);
    if (legendary === null) return [];
    return [
      entry(`legendary-${spec.defId}`, known.has(spec.defId), {
        name: legendary.name,
        subtitle: spec.name,
        lines: [legendary.mechanic, legendary.cooldown],
      }),
    ];
  });
}

function skillLines(spec: SkillSpec): string[] {
  const describe = (lines: readonly { text: string }[]): string =>
    lines.map((line) => line.text).join(" · ");
  const base = describe(skillDetails(spec, 1));
  if (spec.kind !== "active") return [base];
  return [
    base,
    ...spec.variants.map(
      (variant) =>
        `${variant.name}: ${describe(skillDetails(spec, 1, variant.id))}`,
    ),
  ];
}

function skillSections(known: ReadonlySet<string>): CodexSectionVm[] {
  return SECTS.map((sectId) => {
    const sect = SECT_SPECS[sectId];
    return {
      title: sectName(sectId),
      entries: [...sect.activeSkills, ...sect.buffSkills].map((skillId) => {
        const spec = skillSpec(skillId)!;
        return entry(skillId, known.has(skillId), {
          name: skillName(skillId),
          subtitle: spec.kind === "buff" ? "Buff" : "Chiêu chủ động",
          elements: [elementVm(sect.element)],
          lines: skillLines(spec),
        });
      }),
    };
  });
}

function relicUnlocked({ id, unlock }: RelicSpec, meta: MetaSave): boolean {
  return (
    unlock.kind === "default" ||
    meta.highestBossWaveDefeated >= unlock.wave ||
    meta.unlockedRelics.includes(id)
  );
}

function relicEntry(spec: RelicSpec, meta: MetaSave): CodexEntryVm {
  const unlocked = relicUnlocked(spec, meta);
  const { benefits, drawbacks } = relicCard(spec);
  const hint =
    spec.unlock.kind === "bossDefeated"
      ? `Hạ Trùm ải ${spec.unlock.wave} để mở`
      : "";
  const details = entry(spec.id, unlocked, {
    name: spec.name,
    lines: [
      ...benefits.map((text) => `Lợi: ${text}`),
      ...drawbacks.map((text) => `Hại: ${text}`),
    ],
  });
  return unlocked ? details : { ...details, subtitle: hint };
}

function eventSections(
  known: ReadonlySet<string>,
  meta: MetaSave,
): CodexSectionVm[] {
  return [
    {
      title: "Biến cố",
      entries: EVENT_SPECS.map((spec) =>
        entry(spec.id, known.has(spec.id), {
          name: spec.name,
          lines: [
            spec.description,
            ...spec.choices.map((choice) => `• ${choice.label}`),
          ],
        }),
      ),
    },
    {
      title: "Di vật khởi đầu",
      entries: RELIC_SPECS.map((spec) => relicEntry(spec, meta)),
    },
  ];
}

function tab(
  id: CodexTabId,
  label: string,
  sections: CodexSectionVm[],
  counted: readonly CodexSectionVm[] = sections,
): CodexTabVm {
  const entries = counted.flatMap((section) => section.entries);
  return {
    id,
    label,
    seen: entries.filter((item) => item.seen).length,
    total: entries.length,
    sections,
  };
}

export function codexVm(
  codex: CodexSave,
  meta: MetaSave,
  history: HistorySave,
): CodexVm {
  const hostiles = new Set<string>(codex.hostiles);
  const gear = new Set<string>(codex.gear);
  const skills = new Set<string>(codex.skills);
  const events = new Set<string>(codex.events);
  const templates = {
    title: "Trang bị",
    entries: GEAR_TEMPLATE_SPECS.map((spec, index) =>
      templateEntry(index, gear.has(spec.defId)),
    ),
  };
  const gearSections = [
    templates,
    { title: "Bộ trang bị", entries: setEntries(gear) },
    { title: "Truyền Thuyết", entries: legendaryEntries(gear) },
  ];
  const tabs = [
    tab("hostiles", "Quái", hostileSections(hostiles)),
    tab("gear", "Trang bị", gearSections, [templates]),
    tab("skills", "Kỹ năng", skillSections(skills)),
    tab("events", "Biến cố", eventSections(events, meta)),
  ];
  return {
    tabs,
    seen: tabs.reduce((sum, item) => sum + item.seen, 0),
    total: tabs.reduce((sum, item) => sum + item.total, 0),
    affixes: ELITE_AFFIX_SPECS.map(({ name, behavior }) => ({
      name,
      behavior,
    })),
    records: recordsVm(history.runs),
  };
}
