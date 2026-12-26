import type { SkillTag, StatLine } from "../../contracts/index.ts";
import { childPath } from "./issues.ts";
import { statLineRule, statRule, tagRule } from "./references.ts";
import {
  byKind,
  fraction,
  nonEmpty,
  nonNegative,
  nonZero,
  oneOf,
  positive,
  refine,
  uniqueList,
} from "./rules.ts";

export const SKILL_PARAMS = [
  "chainTargets",
  "projectiles",
  "strikes",
  "blades",
  "pierce",
  "radiusPct",
  "rangePct",
  "durationPct",
  "cooldownPct",
] as const;
export type SkillParam = (typeof SKILL_PARAMS)[number];

export const EFFECT_TRIGGERS = [
  "hit",
  "crit",
  "kill",
  "dash",
  "buffCast",
  "shieldBreak",
  "waveStart",
] as const;
export type EffectTrigger = (typeof EFFECT_TRIGGERS)[number];

export const RUN_MODIFIERS = [
  "goldIncomePct",
  "shopPricePct",
  "rerollCostPct",
  "waveHealPct",
  "xpPct",
  "buffCooldownPct",
  "dashCooldownPct",
  "damageTakenPct",
] as const;
export type RunModifier = (typeof RUN_MODIFIERS)[number];

export type TriggeredAction =
  | {
      readonly kind: "strike";
      readonly radius: number;
      readonly damagePct: number;
      readonly tags: readonly SkillTag[];
    }
  | { readonly kind: "heal"; readonly maxHpPct: number }
  | { readonly kind: "shield"; readonly maxHpPct: number }
  | {
      readonly kind: "stun";
      readonly radius: number;
      readonly seconds: number;
    }
  | {
      readonly kind: "empower";
      readonly bonus: StatLine;
      readonly seconds: number;
    };

export type ContentEffect =
  | ({ readonly kind: "stat" } & StatLine)
  | {
      readonly kind: "tagDamage";
      readonly tag: SkillTag;
      readonly damagePct: number;
    }
  | {
      readonly kind: "tagParam";
      readonly tag: SkillTag;
      readonly param: SkillParam;
      readonly value: number;
    }
  | {
      readonly kind: "triggered";
      readonly trigger: EffectTrigger;
      readonly tags: readonly SkillTag[];
      readonly chance: number;
      readonly cooldownSeconds: number;
      readonly action: TriggeredAction;
    }
  | {
      readonly kind: "runModifier";
      readonly modifier: RunModifier;
      readonly value: number;
    };

const actionRule = byKind<TriggeredAction>({
  strike: {
    radius: positive,
    damagePct: positive,
    tags: uniqueList(tagRule),
  },
  heal: { maxHpPct: fraction },
  shield: { maxHpPct: fraction },
  stun: { radius: positive, seconds: positive },
  empower: { bonus: statLineRule, seconds: positive },
});

const PARAM_TAGS: Readonly<Partial<Record<SkillParam, readonly SkillTag[]>>> = {
  chainTargets: ["chain"],
  projectiles: ["projectile", "boomerang"],
  strikes: ["strike"],
  blades: ["orbit"],
  pierce: ["projectile", "boomerang"],
};

export const contentEffectRule = refine(
  byKind<ContentEffect>({
    stat: { stat: statRule, value: nonZero },
    tagDamage: { tag: tagRule, damagePct: nonZero },
    tagParam: { tag: tagRule, param: oneOf(SKILL_PARAMS), value: nonZero },
    triggered: {
      trigger: oneOf(EFFECT_TRIGGERS),
      tags: uniqueList(tagRule),
      chance: fraction,
      cooldownSeconds: nonNegative,
      action: actionRule,
    },
    runModifier: { modifier: oneOf(RUN_MODIFIERS), value: nonZero },
  }),
  (effect, path, report) => {
    if (effect.kind !== "tagParam") return;
    const tags = PARAM_TAGS[effect.param];
    if (tags === undefined || tags.includes(effect.tag)) return;
    report(
      childPath(path, "param"),
      "contractMismatch",
      `${effect.param} needs the ${tags.join(" or ")} tag`,
    );
  },
);

export const effectPoolRule = nonEmpty(contentEffectRule);
