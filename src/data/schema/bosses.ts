import {
  BOSS_SPECS,
  type BossId,
  type ElementId,
} from "../../contracts/index.ts";
import { inspectAttackIds } from "./enemies.ts";
import {
  hostileAttackRule,
  inspectTelegraphDuration,
  type HostileAttackSpec,
} from "./hostileAttack.ts";
import { childPath, type Report } from "./issues.ts";
import { bossRule, elementRule, waveRule } from "./references.ts";
import {
  arrayOf,
  between,
  both,
  fraction,
  integerBetween,
  nonEmpty,
  nonNegative,
  nullable,
  object,
  oneOf,
  optional,
  positive,
  refine,
  text,
  toListValidator,
  toValidator,
  uniquePool,
  type Rule,
} from "./rules.ts";

export interface BossAttackSpec extends HostileAttackSpec {
  readonly body: 0 | 1 | null;
}

export interface BossPhaseSpec {
  readonly name: string;
  readonly element: ElementId;
  readonly attackIds: readonly string[];
  readonly moveSpeedMultiplier: number;
  readonly cooldownMultiplier: number;
  readonly transitionSeconds: number;
  readonly transitionDamageCapPct?: number;
}

export interface PartnerEnrageSpec {
  readonly moveSpeedMultiplier: number;
  readonly damageMultiplier: number;
  readonly cooldownMultiplier: number;
}

export interface BossSpec {
  readonly id: BossId;
  readonly name: string;
  readonly wave: number;
  readonly bodyCount: number;
  readonly radius: number;
  readonly moveSpeed: number;
  readonly armor: number;
  readonly xpReward: number;
  readonly contactDamageMultiplier: number;
  readonly phaseThresholds: readonly number[];
  readonly phases: readonly BossPhaseSpec[];
  readonly attacks: readonly BossAttackSpec[];
  readonly partnerEnrage: PartnerEnrageSpec | null;
}

const MIN_PHASES = 2;
const MAX_PHASES = 3;

const phaseRule = object<BossPhaseSpec>({
  name: text,
  element: elementRule,
  attackIds: uniquePool(text),
  moveSpeedMultiplier: between(0.5, 2),
  cooldownMultiplier: between(0.5, 1.5),
  transitionSeconds: nonNegative,
  transitionDamageCapPct: optional(fraction),
});

const attackRule: Rule<BossAttackSpec> = both(
  hostileAttackRule,
  object<Pick<BossAttackSpec, "body">>({
    body: oneOf<BossAttackSpec["body"]>([0, 1, null]),
  }),
);

function inspectContract(boss: BossSpec, path: string, report: Report): void {
  const contract = BOSS_SPECS[boss.id];
  for (const key of ["wave", "bodyCount"] as const) {
    if (boss[key] === contract[key]) continue;
    report(
      childPath(path, key),
      "contractMismatch",
      `${boss.id} needs ${contract[key]}`,
    );
  }
  if ((boss.partnerEnrage !== null) !== contract.bodyCount > 1) {
    report(
      childPath(path, "partnerEnrage"),
      "contractMismatch",
      "only a two-body boss has a partner enrage",
    );
  }
}

function inspectThresholds(boss: BossSpec, path: string, report: Report): void {
  const thresholds = boss.phaseThresholds;
  thresholds.forEach((threshold, index) => {
    if (index > 0 && threshold >= thresholds[index - 1]!) {
      report(
        childPath(childPath(path, "phaseThresholds"), index),
        "outOfRange",
        "thresholds must descend",
      );
    }
  });
  const phaseCount = thresholds.length + 1;
  if (phaseCount < MIN_PHASES || phaseCount > MAX_PHASES) {
    report(
      childPath(path, "phaseThresholds"),
      "invalidCount",
      `bosses have ${MIN_PHASES}-${MAX_PHASES} phases`,
    );
  }
  if (boss.phases.length !== phaseCount) {
    report(
      childPath(path, "phases"),
      "invalidCount",
      `expected ${phaseCount} phases`,
    );
  }
}

function inspectElements(boss: BossSpec, path: string, report: Report): void {
  const { element } = BOSS_SPECS[boss.id];
  boss.phases.forEach((phase, index) => {
    const previous = boss.phases[index - 1];
    const valid =
      element === "shifting"
        ? phase.element !== previous?.element
        : phase.element === element;
    if (valid) return;
    report(
      childPath(childPath(childPath(path, "phases"), index), "element"),
      "contractMismatch",
      element === "shifting"
        ? "every phase must shift to another element"
        : `${boss.id} stays ${element}`,
    );
  });
}

function inspectPhaseAttacks(
  boss: BossSpec,
  path: string,
  report: Report,
): void {
  const known = new Set(boss.attacks.map((attack) => attack.id));
  boss.phases.forEach((phase, phaseIndex) => {
    const pool = childPath(
      childPath(childPath(path, "phases"), phaseIndex),
      "attackIds",
    );
    phase.attackIds.forEach((id, index) => {
      if (known.has(id)) return;
      report(childPath(pool, index), "unknownReference", `no attack ${id}`);
    });
  });
}

function inspectBodyCoverage(
  boss: BossSpec,
  path: string,
  report: Report,
): void {
  if (boss.bodyCount === 1) return;
  const bodyById = new Map(
    boss.attacks.map((attack) => [attack.id, attack.body]),
  );
  boss.phases.forEach((phase, phaseIndex) => {
    const armed = new Set<number | null | undefined>(
      phase.attackIds.map((id) => bodyById.get(id)),
    );
    for (let body = 0; body < boss.bodyCount; body += 1) {
      if (armed.has(body)) continue;
      report(
        childPath(childPath(childPath(path, "phases"), phaseIndex), "attackIds"),
        "missingContent",
        `body ${body} has no attack in this phase`,
      );
    }
  });
}

function inspectAttacks(boss: BossSpec, path: string, report: Report): void {
  inspectAttackIds(boss.attacks, path, report);
  boss.attacks.forEach((attack, index) => {
    const attackPath = childPath(childPath(path, "attacks"), index);
    inspectTelegraphDuration(attack.telegraph, boss.wave, attackPath, report);
    if ((attack.body === null) !== (boss.bodyCount === 1)) {
      report(
        childPath(attackPath, "body"),
        "contractMismatch",
        "only two-body bosses assign attacks to a body",
      );
    }
  });
}

export const bossSpecRule = refine(
  object<BossSpec>({
    id: bossRule,
    name: text,
    wave: waveRule,
    bodyCount: integerBetween(1, 2),
    radius: between(20, 80),
    moveSpeed: between(40, 320),
    armor: nonNegative,
    xpReward: positive,
    contactDamageMultiplier: nonNegative,
    phaseThresholds: arrayOf(between(0.05, 0.95)),
    phases: nonEmpty(phaseRule),
    attacks: nonEmpty(attackRule),
    partnerEnrage: nullable(
      object<PartnerEnrageSpec>({
        moveSpeedMultiplier: between(1, 2),
        damageMultiplier: between(1, 2),
        cooldownMultiplier: between(0.5, 1),
      }),
    ),
  }),
  inspectContract,
  inspectThresholds,
  inspectElements,
  inspectPhaseAttacks,
  inspectBodyCoverage,
  inspectAttacks,
);

export const validateBossSpec = toValidator(bossSpecRule);
export const validateBossSpecs = toListValidator(bossSpecRule, "id");
