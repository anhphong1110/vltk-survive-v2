import {
  BOSS_WAVES,
  POTION_SPECS,
  ZONES,
  potionPurchaseCap,
  type BossWave,
  type ManualId,
  type PotionId,
  type RelicId,
  type SkillTag,
  type StatLine,
} from "../../contracts/index.ts";
import { effectPoolRule, type ContentEffect } from "./effects.ts";
import {
  childPath,
  collectIssues,
  type Report,
  type ValidationIssue,
} from "./issues.ts";
import {
  manualIdRule,
  potionRule,
  relicIdRule,
  statLineRule,
  tagRule,
} from "./references.ts";
import {
  arrayOf,
  byKind,
  integerBetween,
  object,
  oneOf,
  positive,
  refine,
  text,
  toListValidator,
  toValidator,
  uniqueList,
  type Rule,
} from "./rules.ts";

export interface TomeSpec {
  readonly id: ManualId;
  readonly name: string;
  readonly requiredTags: readonly SkillTag[];
  readonly offerWeight: number;
  readonly effects: readonly ContentEffect[];
}

export type RelicUnlock =
  | { readonly kind: "default" }
  | { readonly kind: "bossDefeated"; readonly wave: BossWave };

export interface RelicSpec {
  readonly id: RelicId;
  readonly name: string;
  readonly unlock: RelicUnlock;
  readonly benefits: readonly ContentEffect[];
  readonly drawbacks: readonly ContentEffect[];
}

export interface PotionSpec {
  readonly id: PotionId;
  readonly name: string;
  readonly bonus: StatLine;
  readonly baseCost: number;
  readonly capByZone: readonly number[];
}

export const tomeRule = object<TomeSpec>({
  id: manualIdRule,
  name: text,
  requiredTags: uniqueList(tagRule),
  offerWeight: positive,
  effects: effectPoolRule,
});

export const relicRule = object<RelicSpec>({
  id: relicIdRule,
  name: text,
  unlock: byKind<RelicUnlock>({
    default: {},
    bossDefeated: { wave: oneOf(BOSS_WAVES, "outOfRange") },
  }),
  benefits: effectPoolRule,
  drawbacks: effectPoolRule,
});

function inspectPotionPrice(
  potion: PotionSpec,
  path: string,
  report: Report,
): void {
  const contract = POTION_SPECS[potion.id];
  if (
    potion.bonus.stat !== contract.bonus.stat ||
    potion.bonus.value !== contract.bonus.value
  ) {
    report(
      childPath(path, "bonus"),
      "contractMismatch",
      `expected ${contract.bonus.stat} ${contract.bonus.value}`,
    );
  }
  if (potion.baseCost !== contract.baseCost) {
    report(
      childPath(path, "baseCost"),
      "contractMismatch",
      `expected ${contract.baseCost}`,
    );
  }
}

function inspectPotionCaps(
  potion: PotionSpec,
  path: string,
  report: Report,
): void {
  const capsPath = childPath(path, "capByZone");
  if (potion.capByZone.length !== ZONES.length) {
    report(capsPath, "invalidCount", `expected ${ZONES.length} zone caps`);
    return;
  }
  ZONES.forEach((zone, index) => {
    const cap = potionPurchaseCap(potion.id, zone);
    if (potion.capByZone[index] === cap) return;
    report(childPath(capsPath, index), "contractMismatch", `expected ${cap}`);
  });
}

export const potionSpecRule = refine(
  object<PotionSpec>({
    id: potionRule,
    name: text,
    bonus: statLineRule,
    baseCost: positive,
    capByZone: arrayOf(integerBetween(1, 10)),
  }),
  inspectPotionPrice,
  inspectPotionCaps,
);

const relicPoolRule: Rule<readonly RelicSpec[]> = refine(
  arrayOf(relicRule),
  (relics, path, report) => {
    const defaults = relics.filter((relic) => relic.unlock.kind === "default");
    if (defaults.length !== 1) {
      report(path, "invalidCount", "exactly one relic is unlocked by default");
    }
  },
);

const validateRelicList = toListValidator(relicRule, "id");

export const validateTomeSpec = toValidator(tomeRule);
export const validateTomeSpecs = toListValidator(tomeRule, "id");
export const validateRelicSpec = toValidator(relicRule);
export function validateRelicSpecs(
  value: unknown,
  path = "",
): ValidationIssue[] {
  const issues = validateRelicList(value, path);
  if (issues.length > 0) return issues;
  return collectIssues((report) => {
    relicPoolRule(value, path, report);
  });
}
export const validatePotionSpec = toValidator(potionSpecRule);
export const validatePotionSpecs = toListValidator(potionSpecRule, "id");
