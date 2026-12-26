import {
  GEAR_RARITIES,
  GEAR_SLOTS,
  MANUAL_OFFER_COUNT,
  MANUAL_OFFER_WAVES,
  SECTS,
  SET_BONUS_PIECES,
  ZONES,
  eliteAffixRange,
  type SectId,
  type SkillTag,
} from "../../contracts/index.ts";
import type { EliteAffixSpec } from "./affixes.ts";
import type { BossSpec } from "./bosses.ts";
import type { EnemySpec } from "./enemies.ts";
import type { GearSetSpec, GearTemplateSpec } from "./gear.ts";
import { childPath, type Report } from "./issues.ts";
import type { LegendaryEffectSpec } from "./legendaries.ts";
import type { TomeSpec } from "./progression.ts";
import type { SkillSpec } from "./skills.ts";
import type { WaveTableSpec } from "./waves.ts";

export interface CrossReferencedContent {
  readonly skills: readonly SkillSpec[];
  readonly enemies: readonly EnemySpec[];
  readonly affixes: readonly EliteAffixSpec[];
  readonly bosses: readonly BossSpec[];
  readonly waves: readonly WaveTableSpec[];
  readonly gear: readonly GearTemplateSpec[];
  readonly gearSets: readonly GearSetSpec[];
  readonly legendaries: readonly LegendaryEffectSpec[];
  readonly tomes: readonly TomeSpec[];
}

type CrossReferenceInspection = (
  content: CrossReferencedContent,
  report: Report,
) => void;

const MIN_ENEMIES_PER_ZONE = 3;
const MIN_TOMES_PER_SECT = MANUAL_OFFER_WAVES.length - 1 + MANUAL_OFFER_COUNT;

function sectActiveTags(
  skills: readonly SkillSpec[],
  sect: SectId,
): ReadonlySet<SkillTag> {
  return new Set(
    skills
      .filter((skill) => skill.sect === sect && skill.kind === "active")
      .flatMap((skill) => skill.tags),
  );
}

function matchesAnyTag(
  required: readonly SkillTag[],
  available: ReadonlySet<SkillTag>,
): boolean {
  return required.length === 0 || required.some((tag) => available.has(tag));
}

function isActiveInWave(enemy: EnemySpec, wave: number): boolean {
  return enemy.firstWave <= wave && enemy.lastWave >= wave;
}

const inspectZonePools: CrossReferenceInspection = ({ enemies }, report) => {
  for (const zone of ZONES) {
    const count = enemies.filter((enemy) => enemy.zone === zone).length;
    if (count < MIN_ENEMIES_PER_ZONE) {
      report(
        "enemies",
        "missingContent",
        `zone ${zone} needs ${MIN_ENEMIES_PER_ZONE} enemies`,
      );
    }
  }
};

const inspectRosters: CrossReferenceInspection = (
  { enemies, waves },
  report,
) => {
  waves.forEach((table, index) => {
    if (table.bossId !== null) return;
    const rosterPath = childPath(childPath("waves", index), "roster");
    const eligible = enemies
      .filter((enemy) => isActiveInWave(enemy, table.wave))
      .map((enemy) => enemy.id);
    table.roster.forEach((id, position) => {
      if (eligible.includes(id)) return;
      report(
        childPath(rosterPath, position),
        "unknownReference",
        `${id} does not spawn in wave ${table.wave}`,
      );
    });
    for (const id of eligible) {
      if (table.roster.includes(id)) continue;
      report(rosterPath, "missingContent", `${id} spawns in this wave`);
    }
  });
};

const inspectAffixPools: CrossReferenceInspection = (
  { affixes, waves },
  report,
) => {
  const firstWaves = new Map(affixes.map((affix) => [affix.id, affix.firstWave]));
  waves.forEach((table, index) => {
    if (table.affixPool.length === 0) return;
    const poolPath = childPath(childPath("waves", index), "affixPool");
    const { max } = eliteAffixRange(table.wave);
    if (table.affixPool.length < max) {
      report(poolPath, "invalidCount", `elites carry up to ${max} affixes`);
    }
    table.affixPool.forEach((id, position) => {
      if ((firstWaves.get(id) ?? Infinity) <= table.wave) return;
      report(
        childPath(poolPath, position),
        "unknownReference",
        `${id} is not available in wave ${table.wave}`,
      );
    });
  });
};

const inspectSummons: CrossReferenceInspection = (
  { bosses, enemies },
  report,
) => {
  const known = new Set<string>(enemies.map((enemy) => enemy.id));
  const inspectOwner = (owner: EnemySpec | BossSpec, path: string): void => {
    owner.attacks.forEach(({ delivery }, index) => {
      if (delivery.kind !== "summon" || known.has(delivery.enemyId)) return;
      const attackPath = childPath(childPath(path, "attacks"), index);
      report(
        childPath(attackPath, "delivery.enemyId"),
        "unknownReference",
        `no enemy ${delivery.enemyId}`,
      );
    });
  };
  enemies.forEach((enemy, index) =>
    inspectOwner(enemy, childPath("enemies", index)),
  );
  bosses.forEach((boss, index) =>
    inspectOwner(boss, childPath("bosses", index)),
  );
};

const inspectGearPools: CrossReferenceInspection = ({ gear }, report) => {
  for (const slot of GEAR_SLOTS) {
    for (const rarity of GEAR_RARITIES) {
      const hasTemplate = gear.some(
        (item) => item.slot === slot && item.rarities.includes(rarity),
      );
      if (!hasTemplate) {
        report("gear", "emptyPool", `no ${rarity} template for ${slot}`);
      }
    }
  }
};

const inspectSetPieces: CrossReferenceInspection = (
  { gear, gearSets },
  report,
) => {
  gearSets.forEach((set, index) => {
    const piecesPath = childPath(childPath("gearSets", index), "pieces");
    const members = gear.filter((item) => item.setId === set.id);
    const memberIds = members.map((item) => item.defId);
    set.pieces.forEach((id, position) => {
      if (memberIds.includes(id)) return;
      report(
        childPath(piecesPath, position),
        "unknownReference",
        `${id} is not part of ${set.id}`,
      );
    });
    for (const id of memberIds) {
      if (set.pieces.includes(id)) continue;
      report(piecesPath, "missingContent", `missing ${id}`);
    }
    const slots = new Set(members.map((item) => item.slot));
    if (slots.size < Math.max(...SET_BONUS_PIECES)) {
      report(piecesPath, "invalidCount", "pieces must cover enough slots");
    }
  });
};

const inspectLegendaryTemplates: CrossReferenceInspection = (
  { gear, legendaries },
  report,
) => {
  legendaries.forEach((effect, index) => {
    const count = gear.filter(
      (item) => item.legendaryEffectId === effect.id,
    ).length;
    if (count !== 1) {
      report(
        childPath("legendaries", index),
        "invalidCount",
        `${effect.id} needs one gear template, found ${count}`,
      );
    }
  });
};

const inspectSectCoverage: CrossReferenceInspection = (
  { legendaries, skills, tomes },
  report,
) => {
  for (const sect of SECTS) {
    const tags = sectActiveTags(skills, sect);
    legendaries.forEach((effect, index) => {
      if (matchesAnyTag(effect.triggerTags, tags)) return;
      report(
        childPath(childPath("legendaries", index), "triggerTags"),
        "unknownReference",
        `no ${sect} skill can trigger ${effect.id}`,
      );
    });
    const eligible = tomes.filter((tome) =>
      matchesAnyTag(tome.requiredTags, tags),
    ).length;
    if (eligible < MIN_TOMES_PER_SECT) {
      report("tomes", "emptyPool", `${sect} needs ${MIN_TOMES_PER_SECT} tomes`);
    }
    const hasDefense = skills.some(
      (skill) =>
        skill.sect === sect && skill.kind === "buff" && skill.role === "defense",
    );
    if (!hasDefense) {
      report("skills", "missingContent", `${sect} needs a defense buff`);
    }
  }
};

export const crossReferenceInspections: readonly CrossReferenceInspection[] = [
  inspectZonePools,
  inspectRosters,
  inspectAffixPools,
  inspectSummons,
  inspectGearPools,
  inspectSetPieces,
  inspectLegendaryTemplates,
  inspectSectCoverage,
];
