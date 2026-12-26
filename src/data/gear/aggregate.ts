import {
  GEAR_SLOTS,
  RARITY_SPECS,
  SET_BONUS_PIECES,
  STATS,
  gemId,
  type ElementId,
  type GearDefId,
  type GearInstance,
  type GearSetId,
  type GearSlot,
  type GemId,
  type ManualId,
  type RelicId,
  type SetBonusId,
  type SlotEnhance,
  type StatId,
  type StatLine,
} from "../../contracts/index.ts";
import { enhanceBonusPct, slotResonance } from "../../rules/economy.ts";
import { evaluateGearRing, type RingElements } from "../../rules/gearRing.ts";
import {
  RUN_MODIFIERS,
  type ContentEffect,
  type GearTemplateSpec,
  type RunModifier,
} from "../schema.ts";
import { GEM_SPECS } from "./gems.ts";
import { LEGENDARY_TEMPLATE_SPECS } from "./legendaryTemplates.ts";
import { MANUAL_SPECS } from "./manuals.ts";
import { RELIC_SPECS } from "./relics.ts";
import { GEAR_SET_SPECS } from "./sets.ts";
import { REGULAR_TEMPLATE_SPECS, SET_TEMPLATE_SPECS } from "./templates.ts";

export const GEAR_TEMPLATE_SPECS: readonly GearTemplateSpec[] = [
  ...REGULAR_TEMPLATE_SPECS,
  ...SET_TEMPLATE_SPECS,
  ...LEGENDARY_TEMPLATE_SPECS,
];

const TEMPLATES_BY_ID: ReadonlyMap<GearDefId, GearTemplateSpec> = new Map(
  GEAR_TEMPLATE_SPECS.map((gear) => [gear.defId, gear]),
);

const GEMS_BY_ID: ReadonlyMap<GemId, StatLine> = new Map(
  GEM_SPECS.flatMap((gem) =>
    ([1, 2, 3] as const).map((tier) => [
      gemId(gem.element, tier),
      { stat: gem.stat, value: gem.valueByTier[tier - 1]! },
    ]),
  ),
);

export function gemStat(id: GemId): StatLine | undefined {
  return GEMS_BY_ID.get(id);
}

export function gearTemplate(defId: GearDefId): GearTemplateSpec {
  const template = TEMPLATES_BY_ID.get(defId);
  if (template === undefined) throw new Error(`Unknown gear ${defId}`);
  return template;
}

export function setBonusIdsFor(
  equipped: readonly GearInstance[],
): SetBonusId[] {
  const counts = new Map<GearSetId, number>();
  for (const item of equipped) {
    const { setId } = gearTemplate(item.defId);
    if (setId !== null) counts.set(setId, (counts.get(setId) ?? 0) + 1);
  }
  const ids: SetBonusId[] = [];
  for (const [setId, count] of counts) {
    for (const pieces of SET_BONUS_PIECES) {
      if (count >= pieces) ids.push(`${setId}-${pieces}`);
    }
  }
  return ids;
}

export function setBonusEffects(
  setBonusIds: readonly SetBonusId[],
): ContentEffect[] {
  return GEAR_SET_SPECS.flatMap((set) =>
    SET_BONUS_PIECES.flatMap((pieces) =>
      setBonusIds.includes(`${set.id}-${pieces}`) ? set.bonuses[pieces] : [],
    ),
  );
}

export function manualEffects(
  manualIds: readonly ManualId[],
): ContentEffect[] {
  return MANUAL_SPECS.flatMap((manual) =>
    manualIds.includes(manual.id) ? manual.effects : [],
  );
}

export function relicEffects(relicId: RelicId | null): ContentEffect[] {
  return RELIC_SPECS.flatMap((relic) =>
    relic.id === relicId ? [...relic.benefits, ...relic.drawbacks] : [],
  );
}

export function runModifierTotals(
  effects: readonly ContentEffect[],
): Record<RunModifier, number> {
  const totals = Object.fromEntries(
    RUN_MODIFIERS.map((modifier) => [modifier, 0]),
  ) as Record<RunModifier, number>;
  for (const effect of effects) {
    if (effect.kind === "runModifier") totals[effect.modifier] += effect.value;
  }
  return totals;
}

export interface GearBonusInput {
  readonly equipped: readonly GearInstance[];
  readonly slotEnhance: SlotEnhance;
  readonly manualIds: readonly ManualId[];
  readonly relicId: RelicId | null;
}

export interface ResonanceBonuses {
  readonly mainTagDamagePct: number;
  readonly maxHpPct: number;
  readonly shieldPct: number;
  readonly critDamagePct: number;
  readonly radiusPct: number;
}

export interface GearBonuses {
  readonly stats: Readonly<Record<StatId, number>>;
  readonly effects: readonly ContentEffect[];
  readonly runModifiers: Readonly<Record<RunModifier, number>>;
  readonly resonance: ResonanceBonuses;
  readonly setBonusIds: readonly SetBonusId[];
  readonly legendaryEffectIds: readonly NonNullable<
    GearTemplateSpec["legendaryEffectId"]
  >[];
  readonly weaponElement: ElementId | null;
}

export function scaledBaseStats(
  item: GearInstance,
  slotEnhance: SlotEnhance,
): StatLine[] {
  const scale =
    RARITY_SPECS[item.rarity].statMultiplier *
    (1 + enhanceBonusPct(slotEnhance[item.slot]));
  return gearTemplate(item.defId).baseStats.map(({ stat, value }) => ({
    stat,
    value: value * scale,
  }));
}

function ringElements(equipped: readonly GearInstance[]): RingElements {
  return Object.fromEntries(
    GEAR_SLOTS.map((slot) => [
      slot,
      equipped.find((item) => item.slot === slot)?.element ?? null,
    ]),
  ) as Record<GearSlot, ElementId | null>;
}

function itemStats(
  item: GearInstance,
  slotEnhance: SlotEnhance,
  hiddenScale: number,
): StatLine[] {
  const { hiddenStat } = gearTemplate(item.defId);
  const lines = scaledBaseStats(item, slotEnhance);
  lines.push({
    stat: hiddenStat.stat,
    value: hiddenStat.value * hiddenScale,
  });
  for (const socket of item.sockets) {
    const gem = socket === null ? undefined : GEMS_BY_ID.get(socket);
    if (gem !== undefined) lines.push(gem);
  }
  if (item.reforgedStat !== undefined) lines.push(item.reforgedStat);
  return lines;
}

function tagPassiveEffects(
  equipped: readonly GearInstance[],
): ContentEffect[] {
  return equipped.flatMap((item) => {
    const { tagPassive } = gearTemplate(item.defId);
    if (item.rarity !== "rare" || tagPassive === null) return [];
    return [
      {
        kind: "tagDamage" as const,
        tag: tagPassive.tag,
        damagePct: tagPassive.effectPct,
      },
    ];
  });
}

function resonanceOf(slotEnhance: SlotEnhance) {
  const weapon = slotResonance(slotEnhance, "weapon");
  const robe = slotResonance(slotEnhance, "robe");
  const hat = slotResonance(slotEnhance, "hat");
  const boots = slotResonance(slotEnhance, "boots");
  const charm = slotResonance(slotEnhance, "charm");
  return {
    bonuses: {
      mainTagDamagePct: weapon?.mainTagDamagePct ?? 0,
      maxHpPct: robe?.maxHpPct ?? 0,
      shieldPct: robe?.shieldPct ?? 0,
      critDamagePct: hat?.critDamagePct ?? 0,
      radiusPct: charm?.radiusPct ?? 0,
    },
    critChance: hat?.critChance ?? 0,
    attackSpeedPct: boots?.attackSpeedPct ?? 0,
    dashCooldownPct: boots?.dashCooldownPct ?? 0,
    buffCooldownPct: charm?.buffCooldownPct ?? 0,
  };
}

export function aggregateGearBonuses(input: GearBonusInput): GearBonuses {
  const stats = Object.fromEntries(STATS.map((stat) => [stat, 0])) as Record<
    StatId,
    number
  >;
  const ring = evaluateGearRing(ringElements(input.equipped));
  for (const item of input.equipped) {
    const scale = ring.hiddenStatScale[item.slot];
    for (const line of itemStats(item, input.slotEnhance, scale)) {
      stats[line.stat] += line.value;
    }
  }
  const setBonusIds = setBonusIdsFor(input.equipped);
  const effects = [
    ...tagPassiveEffects(input.equipped),
    ...setBonusEffects(setBonusIds),
    ...manualEffects(input.manualIds),
    ...relicEffects(input.relicId),
  ];
  for (const effect of effects) {
    if (effect.kind === "stat") stats[effect.stat] += effect.value;
  }
  const resonance = resonanceOf(input.slotEnhance);
  stats.critChance += resonance.critChance;
  stats.attackSpeedPct += resonance.attackSpeedPct;
  const runModifiers = runModifierTotals(effects);
  runModifiers.dashCooldownPct += resonance.dashCooldownPct;
  runModifiers.buffCooldownPct += resonance.buffCooldownPct;
  return {
    stats,
    effects,
    runModifiers,
    resonance: resonance.bonuses,
    setBonusIds,
    legendaryEffectIds: input.equipped.flatMap((item) => {
      const { legendaryEffectId } = gearTemplate(item.defId);
      return legendaryEffectId === null ? [] : [legendaryEffectId];
    }),
    weaponElement:
      input.equipped.find((item) => item.slot === "weapon")?.element ?? null,
  };
}
