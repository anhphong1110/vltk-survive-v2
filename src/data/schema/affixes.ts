import {
  AOE_WIDE_RADIUS,
  AOE_WIDE_TAN_KHI_MULTIPLIER,
  ELITE_AFFIXES,
  MIN_EARLY_TELEGRAPH_SECONDS,
  type AffixId,
} from "../../contracts/index.ts";
import { telegraphRule, type TelegraphSpec } from "./hostileAttack.ts";
import { childPath, type Report } from "./issues.ts";
import { affixRule, waveRule } from "./references.ts";
import {
  between,
  fraction,
  inspectTick,
  integerBetween,
  nonNegative,
  object,
  oneOf,
  positive,
  refine,
  text,
  toListValidator,
  toValidator,
  type Fields,
  type Rule,
} from "./rules.ts";

export interface EliteAffixParams {
  readonly tanKhi: {
    readonly minAoeRadius: number;
    readonly damageTakenMultiplier: number;
  };
  readonly hoGiap: { readonly armorBonus: number };
  readonly tocHanh: {
    readonly moveSpeedMultiplier: number;
    readonly attackCooldownMultiplier: number;
  };
  readonly phanTach: {
    readonly childCount: number;
    readonly childHpRatio: number;
    readonly childRadiusMultiplier: number;
    readonly childDamageMultiplier: number;
  };
  readonly hoaHoan: {
    readonly telegraph: TelegraphSpec;
    readonly cooldownSeconds: number;
    readonly damageMultiplier: number;
  };
  readonly hanSuong: {
    readonly telegraph: TelegraphSpec;
    readonly cooldownSeconds: number;
    readonly fieldSeconds: number;
    readonly tickSeconds: number;
    readonly tickDamageMultiplier: number;
  };
  readonly lienKet: {
    readonly linkRange: number;
    readonly sharedDamagePct: number;
  };
  readonly phanChan: {
    readonly telegraph: TelegraphSpec;
    readonly cooldownSeconds: number;
    readonly triggerHpPct: number;
    readonly windowSeconds: number;
    readonly damageMultiplier: number;
  };
}

export type EliteAffixSpec = {
  readonly [K in AffixId]: {
    readonly id: K;
    readonly name: string;
    readonly firstWave: number;
    readonly spawnWeight: number;
    readonly behavior: string;
    readonly params: EliteAffixParams[K];
  };
}[AffixId];

const paramRules: {
  readonly [K in AffixId]: Fields<EliteAffixParams[K]>;
} = {
  tanKhi: {
    minAoeRadius: oneOf([AOE_WIDE_RADIUS], "contractMismatch"),
    damageTakenMultiplier: oneOf(
      [AOE_WIDE_TAN_KHI_MULTIPLIER],
      "contractMismatch",
    ),
  },
  hoGiap: { armorBonus: positive },
  tocHanh: {
    moveSpeedMultiplier: between(1, 2),
    attackCooldownMultiplier: between(0.5, 1),
  },
  phanTach: {
    childCount: integerBetween(1, 4),
    childHpRatio: fraction,
    childRadiusMultiplier: fraction,
    childDamageMultiplier: fraction,
  },
  hoaHoan: {
    telegraph: telegraphRule,
    cooldownSeconds: positive,
    damageMultiplier: positive,
  },
  hanSuong: {
    telegraph: telegraphRule,
    cooldownSeconds: positive,
    fieldSeconds: positive,
    tickSeconds: positive,
    tickDamageMultiplier: positive,
  },
  lienKet: { linkRange: positive, sharedDamagePct: fraction },
  phanChan: {
    telegraph: telegraphRule,
    cooldownSeconds: positive,
    triggerHpPct: fraction,
    windowSeconds: positive,
    damageMultiplier: positive,
  },
};

const headerRule = object<Omit<EliteAffixSpec, "params">>({
  id: affixRule,
  name: text,
  firstWave: waveRule,
  spawnWeight: nonNegative,
  behavior: text,
});

const paramsRules = new Map<AffixId, Rule<unknown>>(
  ELITE_AFFIXES.map((id) => [
    id,
    object({ params: object(paramRules[id] as Fields<object>) }),
  ]),
);

function inspectAffixTelegraph(
  affix: EliteAffixSpec,
  path: string,
  report: Report,
): void {
  if (!("telegraph" in affix.params)) return;
  const { telegraph, cooldownSeconds } = affix.params;
  const paramsPath = childPath(path, "params");
  if (telegraph.durationSeconds < MIN_EARLY_TELEGRAPH_SECONDS) {
    report(
      childPath(paramsPath, "telegraph.durationSeconds"),
      "telegraphTooShort",
      `elites need at least ${MIN_EARLY_TELEGRAPH_SECONDS}s`,
    );
  }
  if (telegraph.durationSeconds >= cooldownSeconds) {
    report(
      childPath(paramsPath, "cooldownSeconds"),
      "invalidPhaseTiming",
      "the cooldown must outlast the telegraph",
    );
  }
}

function inspectAffixField(
  affix: EliteAffixSpec,
  path: string,
  report: Report,
): void {
  if (affix.id !== "hanSuong") return;
  inspectTick(
    affix.params.tickSeconds,
    affix.params.fieldSeconds,
    childPath(path, "params.tickSeconds"),
    report,
  );
}

export const eliteAffixRule = refine(
  ((value, path, report) =>
    headerRule(value, path, report) &&
    paramsRules.get(value.id)!(value, path, report)) as Rule<EliteAffixSpec>,
  inspectAffixTelegraph,
  inspectAffixField,
);

export const validateEliteAffixSpec = toValidator(eliteAffixRule);
export const validateEliteAffixSpecs = toListValidator(eliteAffixRule, "id");
