import {
  SET_BONUS_PIECES,
  type GearSlot,
  type SlotEnhance,
} from "../../contracts/gear.ts";
import { scaledBaseStats } from "../../data/gear/aggregate.ts";
import { LEGENDARY_SPECS_BY_ID } from "../../data/gear/legendaries.ts";
import { GEAR_SET_SPECS } from "../../data/gear/sets.ts";
import type { GearTemplateSpec } from "../../data/schema.ts";
import { effectText } from "../shared/effectText.ts";
import {
  rarityVm,
  SLOT_LABELS,
  statRow,
  statText,
  type RarityVm,
  type StatRowVm,
} from "../shared/gearLabels.ts";

export const TEMPLATE_LABEL = "Mẫu";

const UNENHANCED: SlotEnhance = {
  weapon: 0,
  robe: 0,
  hat: 0,
  boots: 0,
  charm: 0,
};

export interface TemplateDetailVm {
  readonly label: typeof TEMPLATE_LABEL;
  readonly instanceId: number;
  readonly name: string;
  readonly slot: GearSlot;
  readonly slotLabel: string;
  readonly rarity: RarityVm;
  readonly rarityRange: string;
  readonly stats: readonly StatRowVm[];
  readonly hidden: string;
  readonly passive: string | null;
  readonly set: {
    readonly name: string;
    readonly milestones: readonly string[];
  } | null;
  readonly legendary: {
    readonly name: string;
    readonly mechanic: string;
    readonly cooldown: string;
  } | null;
}

export function setMilestones(setId: string | null) {
  const set = GEAR_SET_SPECS.find((entry) => entry.id === setId);
  if (set === undefined) return null;
  return {
    name: set.name,
    milestones: SET_BONUS_PIECES.map(
      (pieces) =>
        `${pieces} món: ${set.bonuses[pieces].map(effectText).join(" · ")}`,
    ),
  };
}

export function legendaryInfo(template: GearTemplateSpec) {
  const { legendaryEffectId } = template;
  if (legendaryEffectId === null) return null;
  const { name, mechanic, cooldownSeconds } =
    LEGENDARY_SPECS_BY_ID[legendaryEffectId];
  return {
    name,
    mechanic,
    cooldown:
      cooldownSeconds > 0 ? `Hồi ${cooldownSeconds}s` : "Không có hồi chiêu",
  };
}

export function templateDetail(
  template: GearTemplateSpec,
  instanceId: number,
): TemplateDetailVm {
  const { defId, slot, rarities, tagPassive } = template;
  const base = rarities[0]!;
  const item = {
    instanceId,
    defId,
    slot,
    rarity: base,
    element: "kim" as const,
    sockets: [],
  };
  return {
    label: TEMPLATE_LABEL,
    instanceId,
    name: template.name,
    slot,
    slotLabel: SLOT_LABELS[slot],
    rarity: rarityVm(base),
    rarityRange: rarities.map((id) => rarityVm(id).label).join(" · "),
    stats: scaledBaseStats(item, UNENHANCED).map(statRow),
    hidden: statText(template.hiddenStat),
    passive: tagPassive
      ? `Bậc Hiếm: ${effectText({ kind: "tagDamage", tag: tagPassive.tag, damagePct: tagPassive.effectPct })}`
      : null,
    set: setMilestones(template.setId),
    legendary: legendaryInfo(template),
  };
}
