import {
  BOSSES,
  ELEMENTS,
  ELITE_AFFIXES,
  EVENTS,
  GEAR_SETS,
  GEAR_SLOTS,
  LEGENDARY_EFFECTS,
  POTIONS,
  ROUTE_FORKS,
  TOTAL_WAVES,
} from "../../contracts/index.ts";
import { validateEliteAffixSpecs, type EliteAffixSpec } from "./affixes.ts";
import { validateBossSpecs, type BossSpec } from "./bosses.ts";
import { crossReferenceInspections } from "./crossReferences.ts";
import { validateEnemySpecs, type EnemySpec } from "./enemies.ts";
import {
  validateGearSetSpecs,
  validateGearTemplateSpecs,
  validateGemSpecs,
  validateReforgePoolSpecs,
  type GearSetSpec,
  type GearTemplateSpec,
  type GemSpec,
  type ReforgePoolSpec,
} from "./gear.ts";
import {
  childPath,
  collectIssues,
  type ValidationIssue,
  type Validator,
} from "./issues.ts";
import {
  validateLegendaryEffectSpecs,
  type LegendaryEffectSpec,
} from "./legendaries.ts";
import {
  validatePotionSpecs,
  validateRelicSpecs,
  validateTomeSpecs,
  type PotionSpec,
  type RelicSpec,
  type TomeSpec,
} from "./progression.ts";
import { SKILL_IDS } from "./references.ts";
import {
  validateEventSpecs,
  validateRouteSpecs,
  type EventSpec,
  type RouteSpec,
} from "./routes.ts";
import { validateSkillSpecs, type SkillSpec } from "./skills.ts";
import { validateWaveTableSpecs, type WaveTableSpec } from "./waves.ts";

export interface ContentCatalog {
  readonly skills: readonly SkillSpec[];
  readonly enemies: readonly EnemySpec[];
  readonly affixes: readonly EliteAffixSpec[];
  readonly bosses: readonly BossSpec[];
  readonly waves: readonly WaveTableSpec[];
  readonly routes: readonly RouteSpec[];
  readonly events: readonly EventSpec[];
  readonly gear: readonly GearTemplateSpec[];
  readonly gearSets: readonly GearSetSpec[];
  readonly gems: readonly GemSpec[];
  readonly reforgePools: readonly ReforgePoolSpec[];
  readonly legendaries: readonly LegendaryEffectSpec[];
  readonly tomes: readonly TomeSpec[];
  readonly relics: readonly RelicSpec[];
  readonly potions: readonly PotionSpec[];
}

const SECTION_VALIDATORS: Readonly<Record<keyof ContentCatalog, Validator>> = {
  skills: validateSkillSpecs,
  enemies: validateEnemySpecs,
  affixes: validateEliteAffixSpecs,
  bosses: validateBossSpecs,
  waves: validateWaveTableSpecs,
  routes: validateRouteSpecs,
  events: validateEventSpecs,
  gear: validateGearTemplateSpecs,
  gearSets: validateGearSetSpecs,
  gems: validateGemSpecs,
  reforgePools: validateReforgePoolSpecs,
  legendaries: validateLegendaryEffectSpecs,
  tomes: validateTomeSpecs,
  relics: validateRelicSpecs,
  potions: validatePotionSpecs,
};

type SectionKeys = readonly (string | number)[];

function requiredContent(
  catalog: ContentCatalog,
): readonly (readonly [keyof ContentCatalog, SectionKeys, SectionKeys])[] {
  const waves = Array.from({ length: TOTAL_WAVES }, (_, index) => index + 1);
  return [
    ["skills", SKILL_IDS, catalog.skills.map((skill) => skill.id)],
    ["affixes", ELITE_AFFIXES, catalog.affixes.map((affix) => affix.id)],
    ["bosses", BOSSES, catalog.bosses.map((boss) => boss.id)],
    ["waves", waves, catalog.waves.map((table) => table.wave)],
    [
      "routes",
      ROUTE_FORKS.map((fork) => fork.afterWave),
      catalog.routes.map((route) => route.afterWave),
    ],
    ["events", EVENTS, catalog.events.map((event) => event.id)],
    ["gearSets", GEAR_SETS, catalog.gearSets.map((set) => set.id)],
    ["gems", ELEMENTS, catalog.gems.map((gem) => gem.element)],
    ["reforgePools", GEAR_SLOTS, catalog.reforgePools.map((pool) => pool.slot)],
    [
      "legendaries",
      LEGENDARY_EFFECTS,
      catalog.legendaries.map((effect) => effect.id),
    ],
    ["potions", POTIONS, catalog.potions.map((potion) => potion.id)],
  ];
}

function findMissingContent(catalog: ContentCatalog): ValidationIssue[] {
  return collectIssues((report) => {
    for (const [section, required, present] of requiredContent(catalog)) {
      for (const key of required) {
        if (present.includes(key)) continue;
        report(section, "missingContent", `missing ${key}`);
      }
    }
  });
}

function validateSections(catalog: unknown): ValidationIssue[] {
  const sections = Object.keys(SECTION_VALIDATORS) as (keyof ContentCatalog)[];
  return sections.flatMap((section) => {
    const value = (catalog as Partial<ContentCatalog> | null)?.[section];
    return SECTION_VALIDATORS[section](value, childPath("", section));
  });
}

export function validateContentCatalog(value: unknown): ValidationIssue[] {
  const sectionIssues = validateSections(value);
  if (sectionIssues.length > 0) return sectionIssues;
  const catalog = value as ContentCatalog;
  return [
    ...findMissingContent(catalog),
    ...collectIssues((report) => {
      for (const inspect of crossReferenceInspections) inspect(catalog, report);
    }),
  ];
}
