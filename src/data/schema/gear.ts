import {
  GEM_TIERS,
  LEGENDARY_EFFECT_SLOTS,
  SET_BONUS_PIECES,
  type ElementId,
  type GearDef,
  type GearDefId,
  type GearSetId,
  type GearSlot,
  type SetBonusPieces,
  type StatId,
  type TagBonus,
} from "../../contracts/index.ts";
import { effectPoolRule, type ContentEffect } from "./effects.ts";
import { childPath, type Report } from "./issues.ts";
import {
  elementRule,
  gearDefIdRule,
  gearSetRule,
  legendaryRule,
  rarityRule,
  slotRule,
  statLineRule,
  statRule,
  tagRule,
} from "./references.ts";
import {
  arrayOf,
  nonEmpty,
  nullable,
  object,
  positive,
  refine,
  reportDuplicates,
  text,
  toListValidator,
  toValidator,
  uniquePool,
} from "./rules.ts";

export interface GearTemplateSpec extends GearDef {
  readonly name: string;
  readonly dropWeight: number;
}

export interface GearSetSpec {
  readonly id: GearSetId;
  readonly name: string;
  readonly pieces: readonly GearDefId[];
  readonly bonuses: Readonly<Record<SetBonusPieces, readonly ContentEffect[]>>;
}

export interface GemSpec {
  readonly element: ElementId;
  readonly name: string;
  readonly stat: StatId;
  readonly valueByTier: readonly number[];
}

export interface ReforgeLineSpec {
  readonly stat: StatId;
  readonly min: number;
  readonly max: number;
}

export interface ReforgePoolSpec {
  readonly slot: GearSlot;
  readonly lines: readonly ReforgeLineSpec[];
}

function inspectTagPassive(
  gear: GearTemplateSpec,
  path: string,
  report: Report,
): void {
  if (gear.rarities.includes("rare") && gear.tagPassive === null) {
    report(
      childPath(path, "tagPassive"),
      "contractMismatch",
      "rare gear needs a tag passive",
    );
  }
}

function inspectLegendary(
  gear: GearTemplateSpec,
  path: string,
  report: Report,
): void {
  const effectId = gear.legendaryEffectId;
  const isLegendary = gear.rarities.includes("legendary");
  if (isLegendary !== (effectId !== null)) {
    report(
      childPath(path, "legendaryEffectId"),
      "contractMismatch",
      "a legendary effect and the legendary rarity go together",
    );
  }
  if (isLegendary && gear.rarities.length > 1) {
    report(
      childPath(path, "rarities"),
      "invalidCount",
      "a legendary template has no other rarity",
    );
  }
  if (effectId !== null && LEGENDARY_EFFECT_SLOTS[effectId] !== gear.slot) {
    report(
      childPath(path, "slot"),
      "contractMismatch",
      `${effectId} belongs to ${LEGENDARY_EFFECT_SLOTS[effectId]}`,
    );
  }
}

function inspectBaseStats(
  gear: GearTemplateSpec,
  path: string,
  report: Report,
): void {
  const statsPath = childPath(path, "baseStats");
  reportDuplicates(
    gear.baseStats,
    (line) => line.stat,
    (index) => childPath(statsPath, index),
    report,
    "duplicateValue",
  );
}

const positiveStatRule = refine(statLineRule, (line, path, report) => {
  if (line.value <= 0) {
    report(childPath(path, "value"), "outOfRange", "gear stats are positive");
  }
});

export const gearTemplateRule = refine(
  object<GearTemplateSpec>({
    defId: gearDefIdRule,
    name: text,
    slot: slotRule,
    rarities: uniquePool(rarityRule),
    baseStats: nonEmpty(positiveStatRule),
    hiddenStat: positiveStatRule,
    setId: nullable(gearSetRule),
    tagPassive: nullable(
      object<TagBonus>({ tag: tagRule, effectPct: positive }),
    ),
    legendaryEffectId: nullable(legendaryRule),
    dropWeight: positive,
  }),
  inspectTagPassive,
  inspectLegendary,
  inspectBaseStats,
);

export const gearSetSpecRule = refine(
  object<GearSetSpec>({
    id: gearSetRule,
    name: text,
    pieces: uniquePool(gearDefIdRule),
    bonuses: object<GearSetSpec["bonuses"]>({
      2: effectPoolRule,
      4: effectPoolRule,
    }),
  }),
  (set, path, report) => {
    const largest = Math.max(...SET_BONUS_PIECES);
    if (set.pieces.length < largest) {
      report(
        childPath(path, "pieces"),
        "invalidCount",
        `a set needs at least ${largest} pieces`,
      );
    }
  },
);

export const gemRule = refine(
  object<GemSpec>({
    element: elementRule,
    name: text,
    stat: statRule,
    valueByTier: arrayOf(positive),
  }),
  (gem, path, report) => {
    const valuesPath = childPath(path, "valueByTier");
    if (gem.valueByTier.length !== GEM_TIERS.length) {
      report(valuesPath, "invalidCount", `expected ${GEM_TIERS.length} tiers`);
    }
    gem.valueByTier.forEach((value, index) => {
      if (index === 0 || value > gem.valueByTier[index - 1]!) return;
      report(childPath(valuesPath, index), "outOfRange", "tiers must grow");
    });
  },
);

const reforgeLineRule = refine(
  object<ReforgeLineSpec>({ stat: statRule, min: positive, max: positive }),
  (line, path, report) => {
    if (line.min > line.max) {
      report(childPath(path, "max"), "outOfRange", "max must be >= min");
    }
  },
);

export const reforgePoolRule = object<ReforgePoolSpec>({
  slot: slotRule,
  lines: nonEmpty(reforgeLineRule),
});

export const validateGearTemplateSpec = toValidator(gearTemplateRule);
export const validateGearTemplateSpecs = toListValidator(
  gearTemplateRule,
  "defId",
);
export const validateGearSetSpec = toValidator(gearSetSpecRule);
export const validateGearSetSpecs = toListValidator(gearSetSpecRule, "id");
export const validateGemSpecs = toListValidator(gemRule, "element");
export const validateReforgePoolSpecs = toListValidator(
  reforgePoolRule,
  "slot",
);
