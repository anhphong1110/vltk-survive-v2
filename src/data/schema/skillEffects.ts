import { ARENA_HALF_WIDTH_SU, type ElementId } from "../../contracts/index.ts";
import { childPath } from "./issues.ts";
import { elementRule } from "./references.ts";
import {
  between,
  byKind,
  fraction,
  inspectTick,
  nonNegative,
  oneOf,
  positive,
  positiveUpTo,
  refine,
} from "./rules.ts";
import {
  variantLevelValuesRule,
  type VariantLevelValues,
} from "./skillDelivery.ts";

export type SkillEffect =
  | { readonly kind: "stun"; readonly seconds: number }
  | {
      readonly kind: "slow";
      readonly speedMultiplier: number;
      readonly seconds: number;
    }
  | { readonly kind: "pull"; readonly suPerSecond: number }
  | {
      readonly kind: "execute";
      readonly hpRatio: number;
      readonly damageMultiplier: number;
    }
  | {
      readonly kind: "groundFire";
      readonly radius: number;
      readonly seconds: number;
      readonly tickSeconds: number;
      readonly tickDamage: VariantLevelValues;
    }
  | {
      readonly kind: "explosion";
      readonly trigger: "expire" | "kill";
      readonly radius: number;
      readonly damagePct: number;
    }
  | {
      readonly kind: "healOnKill";
      readonly maxHpPct: number;
      readonly maxKillsPerCast: number;
    }
  | { readonly kind: "armorPen"; readonly ratio: number }
  | {
      readonly kind: "vsArmor";
      readonly minArmor: number;
      readonly damageMultiplier: number;
    }
  | {
      readonly kind: "numb";
      readonly element: ElementId;
      readonly attackSpeedMultiplier: number;
      readonly seconds: number;
    }
  | { readonly kind: "shred"; readonly perHit: number; readonly max: number }
  | {
      readonly kind: "burn";
      readonly seconds: number;
      readonly damagePct: number;
      readonly stackElement: ElementId;
      readonly maxStacks: number;
    }
  | {
      readonly kind: "chainOnDeath";
      readonly range: number;
      readonly damagePct: number;
    }
  | {
      readonly kind: "linger";
      readonly element: ElementId;
      readonly seconds: number;
    }
  | { readonly kind: "eliteBonus"; readonly damagePct: number }
  | { readonly kind: "nova"; readonly radius: number }
  | {
      readonly kind: "healOnHit";
      readonly maxHpPct: number;
      readonly capPct: number;
    }
  | { readonly kind: "resonanceStrike"; readonly strikes: number }
  | { readonly kind: "critBonus"; readonly bonus: number }
  | {
      readonly kind: "seal";
      readonly delaySeconds: number;
      readonly accumulatePct: number;
      readonly counterElement: ElementId;
      readonly counterPct: number;
      readonly spreadTargets: number;
      readonly spreadPct: number;
    }
  | { readonly kind: "contactBlast"; readonly radius: number }
  | {
      readonly kind: "fireTrail";
      readonly radius: number;
      readonly seconds: number;
      readonly tickSeconds: number;
      readonly damagePct: number;
    }
  | {
      readonly kind: "sparks";
      readonly speed: number;
      readonly maxDistance: number;
      readonly radius: number;
      readonly damagePct: number;
    }
  | {
      readonly kind: "eliteShield";
      readonly maxHpPct: number;
      readonly capPct: number;
    };

const distance = positiveUpTo(ARENA_HALF_WIDTH_SU);

export const skillEffectRule = refine(
  byKind<SkillEffect>({
    stun: { seconds: positiveUpTo(3) },
    slow: { speedMultiplier: between(0.2, 0.95), seconds: positive },
    pull: { suPerSecond: positive },
    execute: { hpRatio: fraction, damageMultiplier: between(1, 3) },
    groundFire: {
      radius: distance,
      seconds: positive,
      tickSeconds: positive,
      tickDamage: variantLevelValuesRule,
    },
    explosion: {
      trigger: oneOf(["expire", "kill"]),
      radius: distance,
      damagePct: positive,
    },
    healOnKill: { maxHpPct: fraction, maxKillsPerCast: positive },
    armorPen: { ratio: fraction },
    vsArmor: { minArmor: positive, damageMultiplier: between(1, 3) },
    numb: {
      element: elementRule,
      attackSpeedMultiplier: between(0.2, 0.95),
      seconds: positive,
    },
    shred: { perHit: fraction, max: fraction },
    burn: {
      seconds: positive,
      damagePct: positive,
      stackElement: elementRule,
      maxStacks: positive,
    },
    chainOnDeath: { range: distance, damagePct: positive },
    linger: { element: elementRule, seconds: positive },
    eliteBonus: { damagePct: positive },
    nova: { radius: distance },
    healOnHit: { maxHpPct: fraction, capPct: fraction },
    resonanceStrike: { strikes: positive },
    critBonus: { bonus: positive },
    seal: {
      delaySeconds: positive,
      accumulatePct: fraction,
      counterElement: elementRule,
      counterPct: fraction,
      spreadTargets: nonNegative,
      spreadPct: between(0, 1),
    },
    contactBlast: { radius: distance },
    fireTrail: {
      radius: distance,
      seconds: positive,
      tickSeconds: positive,
      damagePct: positive,
    },
    sparks: {
      speed: positive,
      maxDistance: distance,
      radius: distance,
      damagePct: positive,
    },
    eliteShield: { maxHpPct: fraction, capPct: fraction },
  }),
  (effect, path, report) => {
    if (effect.kind !== "groundFire" && effect.kind !== "fireTrail") return;
    inspectTick(
      effect.tickSeconds,
      effect.seconds,
      childPath(path, "tickSeconds"),
      report,
    );
  },
);
