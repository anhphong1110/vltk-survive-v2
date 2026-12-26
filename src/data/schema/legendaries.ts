import {
  CAN_LONG_VAN_LIMITS,
  DOAN_HON_DAO_TRIGGER_TAGS,
  LEGENDARY_EFFECTS,
  LEGENDARY_EFFECT_SLOTS,
  UNG_CUOI_GIO_COOLDOWN_SECONDS,
  type GearSlot,
  type LegendaryEffectId,
  type SkillTag,
} from "../../contracts/index.ts";
import { childPath, type Report } from "./issues.ts";
import { legendaryRule, slotRule, tagRule } from "./references.ts";
import {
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
  uniqueList,
  type Fields,
  type Rule,
} from "./rules.ts";

export const LEGENDARY_TRIGGERS = [
  "skillHit",
  "crit",
  "shieldBreakOrBurst",
  "excessLifeSteal",
  "dashEnd",
  "standStill",
  "dashThroughDanger",
  "moveAndKill",
  "buffCast",
  "alternate",
] as const;
export type LegendaryTrigger = (typeof LEGENDARY_TRIGGERS)[number];

export interface LegendaryEffectParams {
  readonly canLongVan: {
    readonly extraHits: number;
    readonly damagePct: number;
  };
  readonly doanHonDao: {
    readonly charges: number;
    readonly armorPenBonus: number;
    readonly bleedSeconds: number;
    readonly bleedTickSeconds: number;
    readonly bleedDamagePct: number;
  };
  readonly giapVayDong: {
    readonly hpLossPct: number;
    readonly windowSeconds: number;
    readonly novaRadius: number;
    readonly novaDamagePct: number;
    readonly buffCooldownRefundPct: number;
  };
  readonly huyetTamY: {
    readonly lifeStealPct: number;
    readonly shieldMaxHpPct: number;
    readonly shieldSeconds: number;
  };
  readonly muLongHac: {
    readonly rangePct: number;
    readonly windowSeconds: number;
  };
  readonly voAnhQuan: {
    readonly stillSeconds: number;
    readonly damagePct: number;
  };
  readonly ungCuoiGio: {
    readonly graceSeconds: number;
    readonly dashCooldownRefundPct: number;
    readonly attackSpeedPct: number;
    readonly hasteSeconds: number;
  };
  readonly hanBangLy: {
    readonly trailRadius: number;
    readonly trailSeconds: number;
    readonly speedMultiplier: number;
    readonly burstRadius: number;
    readonly burstDamagePct: number;
  };
  readonly ngocBoiSongNgu: {
    readonly radiusPct: number;
    readonly damagePct: number;
  };
  readonly amDuongBoi: {
    readonly damagePct: number;
    readonly kimArmorPenBonus: number;
    readonly mocHealMaxHpPct: number;
    readonly thuySpeedMultiplier: number;
    readonly thuySlowSeconds: number;
    readonly hoaBurnSeconds: number;
    readonly hoaBurnTickSeconds: number;
    readonly hoaBurnDamagePct: number;
    readonly thoStunSeconds: number;
  };
}

export type LegendaryEffectSpec = {
  readonly [K in LegendaryEffectId]: {
    readonly id: K;
    readonly name: string;
    readonly slot: GearSlot;
    readonly trigger: LegendaryTrigger;
    readonly triggerTags: readonly SkillTag[];
    readonly cooldownSeconds: number;
    readonly mechanic: string;
    readonly params: LegendaryEffectParams[K];
  };
}[LegendaryEffectId];

const paramRules: {
  readonly [K in LegendaryEffectId]: Fields<LegendaryEffectParams[K]>;
} = {
  canLongVan: { extraHits: integerBetween(1, 6), damagePct: fraction },
  doanHonDao: {
    charges: integerBetween(1, 3),
    armorPenBonus: fraction,
    bleedSeconds: positive,
    bleedTickSeconds: positive,
    bleedDamagePct: positive,
  },
  giapVayDong: {
    hpLossPct: fraction,
    windowSeconds: positive,
    novaRadius: positive,
    novaDamagePct: positive,
    buffCooldownRefundPct: fraction,
  },
  huyetTamY: {
    lifeStealPct: fraction,
    shieldMaxHpPct: fraction,
    shieldSeconds: positive,
  },
  muLongHac: { rangePct: fraction, windowSeconds: positive },
  voAnhQuan: { stillSeconds: positive, damagePct: positive },
  ungCuoiGio: {
    graceSeconds: positive,
    dashCooldownRefundPct: fraction,
    attackSpeedPct: positive,
    hasteSeconds: positive,
  },
  hanBangLy: {
    trailRadius: positive,
    trailSeconds: positive,
    speedMultiplier: fraction,
    burstRadius: positive,
    burstDamagePct: positive,
  },
  ngocBoiSongNgu: { radiusPct: positive, damagePct: positive },
  amDuongBoi: {
    damagePct: positive,
    kimArmorPenBonus: fraction,
    mocHealMaxHpPct: fraction,
    thuySpeedMultiplier: fraction,
    thuySlowSeconds: positive,
    hoaBurnSeconds: positive,
    hoaBurnTickSeconds: positive,
    hoaBurnDamagePct: positive,
    thoStunSeconds: positive,
  },
};

const headerRule = object<Omit<LegendaryEffectSpec, "params">>({
  id: legendaryRule,
  name: text,
  slot: slotRule,
  trigger: oneOf(LEGENDARY_TRIGGERS),
  triggerTags: uniqueList(tagRule),
  cooldownSeconds: nonNegative,
  mechanic: text,
});

const paramsRules = new Map<LegendaryEffectId, Rule<unknown>>(
  LEGENDARY_EFFECTS.map((id) => [
    id,
    object({ params: object(paramRules[id] as Fields<object>) }),
  ]),
);

const effectWithParamsRule: Rule<LegendaryEffectSpec> = (
  value,
  path,
  report,
): value is LegendaryEffectSpec =>
  headerRule(value, path, report) &&
  paramsRules.get(value.id)!(value, path, report);

function inspectSlot(
  effect: LegendaryEffectSpec,
  path: string,
  report: Report,
): void {
  const slot = LEGENDARY_EFFECT_SLOTS[effect.id];
  if (effect.slot !== slot) {
    report(
      childPath(path, "slot"),
      "contractMismatch",
      `${effect.id} belongs to ${slot}`,
    );
  }
}

function inspectDamageOverTime(
  effect: LegendaryEffectSpec,
  path: string,
  report: Report,
): void {
  if (effect.id === "doanHonDao") {
    inspectTick(
      effect.params.bleedTickSeconds,
      effect.params.bleedSeconds,
      childPath(path, "params.bleedTickSeconds"),
      report,
    );
  }
  if (effect.id === "amDuongBoi") {
    inspectTick(
      effect.params.hoaBurnTickSeconds,
      effect.params.hoaBurnSeconds,
      childPath(path, "params.hoaBurnTickSeconds"),
      report,
    );
  }
}

function sameTags(
  actual: readonly SkillTag[],
  expected: readonly SkillTag[],
): boolean {
  return (
    actual.length === expected.length &&
    expected.every((tag) => actual.includes(tag))
  );
}

function inspectLockedValues(
  effect: LegendaryEffectSpec,
  path: string,
  report: Report,
): void {
  const lock = (field: string, actual: number, expected: number) => {
    if (actual !== expected) {
      report(
        childPath(path, field),
        "contractMismatch",
        `${effect.id} requires ${expected}`,
      );
    }
  };
  if (effect.id === "canLongVan") {
    const { extraHits, damagePct, cooldownSeconds } = CAN_LONG_VAN_LIMITS;
    lock("params.extraHits", effect.params.extraHits, extraHits);
    lock("params.damagePct", effect.params.damagePct, damagePct);
    lock("cooldownSeconds", effect.cooldownSeconds, cooldownSeconds);
  }
  if (effect.id === "ungCuoiGio") {
    lock(
      "cooldownSeconds",
      effect.cooldownSeconds,
      UNG_CUOI_GIO_COOLDOWN_SECONDS,
    );
  }
  if (
    effect.id === "doanHonDao" &&
    !sameTags(effect.triggerTags, DOAN_HON_DAO_TRIGGER_TAGS)
  ) {
    report(
      childPath(path, "triggerTags"),
      "contractMismatch",
      `doanHonDao must trigger on ${DOAN_HON_DAO_TRIGGER_TAGS.join(", ")}`,
    );
  }
}

export const legendaryEffectRule = refine(
  effectWithParamsRule,
  inspectSlot,
  inspectDamageOverTime,
  inspectLockedValues,
);

export const validateLegendaryEffectSpec = toValidator(legendaryEffectRule);
export const validateLegendaryEffectSpecs = toListValidator(
  legendaryEffectRule,
  "id",
);
