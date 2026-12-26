import {
  ARENA_HALF_WIDTH_SU,
  EARLY_TELEGRAPH_LAST_WAVE,
  MAX_ACTIVE_TELEGRAPHS,
  MIN_EARLY_TELEGRAPH_SECONDS,
  type EnemyId,
  type TelegraphShape,
} from "../../contracts/index.ts";
import { childPath, type Report } from "./issues.ts";
import { enemyIdRule } from "./references.ts";
import {
  between,
  byKind,
  fraction,
  inspectTick,
  integerBetween,
  nonNegative,
  object,
  oneOf,
  optional,
  positive,
  positiveUpTo,
  refine,
  text,
} from "./rules.ts";

export interface GroundFieldSpec {
  readonly radius: number;
  readonly durationSeconds: number;
  readonly tickSeconds: number;
  readonly tickDamageMultiplier: number;
}

export type HostileDelivery =
  | { readonly kind: "impact" }
  | {
      readonly kind: "lunge";
      readonly distance: number;
      readonly speed: number;
    }
  | {
      readonly kind: "projectiles";
      readonly count: number;
      readonly spreadRadians: number;
      readonly speed: number;
      readonly radius: number;
      readonly maxDistance: number;
    }
  | ({ readonly kind: "field" } & GroundFieldSpec)
  | {
      readonly kind: "summon";
      readonly enemyId: EnemyId;
      readonly count: number;
      readonly hpRatio: number;
    }
  | { readonly kind: "selfDestruct"; readonly residue?: GroundFieldSpec }
  | {
      readonly kind: "guard";
      readonly damageReductionPct: number;
      readonly durationSeconds: number;
    };

export interface TelegraphSpec {
  readonly shape: TelegraphShape;
  readonly durationSeconds: number;
  readonly anchor: "self" | "target";
  readonly count: number;
  readonly staggerSeconds: number;
}

export interface HostileAttackSpec {
  readonly id: string;
  readonly name: string;
  readonly range: number;
  readonly cooldownSeconds: number;
  readonly recoverySeconds: number;
  readonly damageMultiplier: number;
  readonly telegraph: TelegraphSpec;
  readonly delivery: HostileDelivery;
}

const distance = positiveUpTo(ARENA_HALF_WIDTH_SU);
const MAX_HOSTILE_PROJECTILES = 24;
const MAX_SUMMONS = 6;

const telegraphShapeRule = refine(
  byKind<TelegraphShape>({
    circle: { radius: distance },
    ring: { innerRadius: positive, outerRadius: distance },
    cone: { radius: distance, halfAngleRadians: positiveUpTo(Math.PI) },
    line: { length: distance, halfWidth: distance },
  }),
  (shape, path, report) => {
    if (shape.kind === "ring" && shape.innerRadius >= shape.outerRadius) {
      report(
        childPath(path, "innerRadius"),
        "outOfRange",
        "innerRadius must be smaller than outerRadius",
      );
    }
  },
);

export const telegraphRule = object<TelegraphSpec>({
  shape: telegraphShapeRule,
  durationSeconds: positive,
  anchor: oneOf(["self", "target"]),
  count: integerBetween(1, MAX_ACTIVE_TELEGRAPHS),
  staggerSeconds: nonNegative,
});

const groundFieldFields = {
  radius: distance,
  durationSeconds: positive,
  tickSeconds: positive,
  tickDamageMultiplier: positive,
};

function inspectFieldTick(
  field: GroundFieldSpec,
  path: string,
  report: Report,
): void {
  inspectTick(
    field.tickSeconds,
    field.durationSeconds,
    childPath(path, "tickSeconds"),
    report,
  );
}

const deliveryRule = refine(
  byKind<HostileDelivery>({
    impact: {},
    lunge: { distance, speed: positive },
    projectiles: {
      count: integerBetween(1, MAX_HOSTILE_PROJECTILES),
      spreadRadians: between(0, 2 * Math.PI),
      speed: positive,
      radius: distance,
      maxDistance: distance,
    },
    field: groundFieldFields,
    summon: {
      enemyId: enemyIdRule,
      count: integerBetween(1, MAX_SUMMONS),
      hpRatio: fraction,
    },
    selfDestruct: {
      residue: optional(
        refine(object<GroundFieldSpec>(groundFieldFields), inspectFieldTick),
      ),
    },
    guard: {
      damageReductionPct: between(0.01, 0.9),
      durationSeconds: positive,
    },
  }),
  (delivery, path, report) => {
    if (delivery.kind === "field") inspectFieldTick(delivery, path, report);
  },
);

function inspectAttackTiming(
  attack: HostileAttackSpec,
  path: string,
  report: Report,
): void {
  const { count, durationSeconds, staggerSeconds } = attack.telegraph;
  const busy =
    durationSeconds + staggerSeconds * (count - 1) + attack.recoverySeconds;
  if (busy > attack.cooldownSeconds) {
    report(
      childPath(path, "cooldownSeconds"),
      "invalidPhaseTiming",
      "telegraph and recovery must fit within the cooldown",
    );
  }
}

export const hostileAttackRule = refine(
  object<HostileAttackSpec>({
    id: text,
    name: text,
    range: distance,
    cooldownSeconds: positive,
    recoverySeconds: positive,
    damageMultiplier: nonNegative,
    telegraph: telegraphRule,
    delivery: deliveryRule,
  }),
  inspectAttackTiming,
);

export function inspectTelegraphDuration(
  telegraph: TelegraphSpec,
  firstWave: number,
  path: string,
  report: Report,
): void {
  if (
    firstWave <= EARLY_TELEGRAPH_LAST_WAVE &&
    telegraph.durationSeconds < MIN_EARLY_TELEGRAPH_SECONDS
  ) {
    report(
      childPath(path, "telegraph.durationSeconds"),
      "telegraphTooShort",
      `waves 1-${EARLY_TELEGRAPH_LAST_WAVE} need at least ${MIN_EARLY_TELEGRAPH_SECONDS}s`,
    );
  }
}
