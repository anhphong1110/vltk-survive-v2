import {
  ENEMY_ARCHETYPES,
  ZONES,
  ZONE_SPECS,
  type ElementId,
  type EnemyArchetype,
  type EnemyId,
  type ZoneId,
} from "../../contracts/index.ts";
import {
  hostileAttackRule,
  inspectTelegraphDuration,
  type HostileAttackSpec,
} from "./hostileAttack.ts";
import { childPath, type Report } from "./issues.ts";
import { elementRule, enemyIdRule, waveRule } from "./references.ts";
import {
  between,
  integerBetween,
  nonEmpty,
  nonNegative,
  object,
  oneOf,
  positive,
  refine,
  reportDuplicates,
  text,
  toListValidator,
  toValidator,
} from "./rules.ts";

export interface EnemySpec {
  readonly id: EnemyId;
  readonly name: string;
  readonly archetype: EnemyArchetype;
  readonly zone: ZoneId;
  readonly firstWave: number;
  readonly lastWave: number;
  readonly element: ElementId;
  readonly radius: number;
  readonly moveSpeed: number;
  readonly armor: number;
  readonly hpWeight: number;
  readonly spawnWeight: number;
  readonly xpReward: number;
  readonly contactDamageMultiplier: number;
  readonly preferredDistance: number;
  readonly attacks: readonly HostileAttackSpec[];
  readonly behavior: string;
}

export function inspectAttackIds(
  attacks: readonly HostileAttackSpec[],
  path: string,
  report: Report,
): void {
  const attacksPath = childPath(path, "attacks");
  reportDuplicates(
    attacks,
    (attack) => attack.id,
    (index) => childPath(childPath(attacksPath, index), "id"),
    report,
  );
}

function inspectZone(enemy: EnemySpec, path: string, report: Report): void {
  const zone = ZONE_SPECS[enemy.zone];
  if (enemy.firstWave > enemy.lastWave) {
    report(
      childPath(path, "lastWave"),
      "outOfRange",
      "lastWave must not precede firstWave",
    );
  }
  if (enemy.firstWave < zone.firstWave || enemy.lastWave > zone.lastWave) {
    report(
      childPath(path, "firstWave"),
      "contractMismatch",
      `zone ${enemy.zone} covers waves ${zone.firstWave}-${zone.lastWave}`,
    );
  }
  if (!zone.elements.includes(enemy.element)) {
    report(
      childPath(path, "element"),
      "contractMismatch",
      `zone ${enemy.zone} allows ${zone.elements.join(", ")}`,
    );
  }
}

function inspectAttacks(enemy: EnemySpec, path: string, report: Report): void {
  inspectAttackIds(enemy.attacks, path, report);
  enemy.attacks.forEach((attack, index) =>
    inspectTelegraphDuration(
      attack.telegraph,
      enemy.firstWave,
      childPath(childPath(path, "attacks"), index),
      report,
    ),
  );
}

export const enemyRule = refine(
  object<EnemySpec>({
    id: enemyIdRule,
    name: text,
    archetype: oneOf(ENEMY_ARCHETYPES),
    zone: oneOf(ZONES, "outOfRange"),
    firstWave: waveRule,
    lastWave: waveRule,
    element: elementRule,
    radius: between(8, 60),
    moveSpeed: between(40, 320),
    armor: nonNegative,
    hpWeight: positive,
    spawnWeight: positive,
    xpReward: integerBetween(1, 100),
    contactDamageMultiplier: nonNegative,
    preferredDistance: nonNegative,
    attacks: nonEmpty(hostileAttackRule),
    behavior: text,
  }),
  inspectZone,
  inspectAttacks,
);

export const validateEnemySpec = toValidator(enemyRule);
export const validateEnemySpecs = toListValidator(enemyRule, "id");
