import type { SimRunModifiers, SimSetup } from "../contracts/sim.ts";
import {
  manualEffects,
  relicEffects,
  runModifierTotals,
} from "../data/gear/aggregate.ts";
import {
  SKILL_PARAMS,
  type ContentEffect,
} from "../data/schema.ts";
import type { ActiveSkillDefinition } from "./definitions.ts";
import type { SkillSlot } from "./skillSlot.ts";

export type TagParamEffect = Extract<ContentEffect, { kind: "tagParam" }>;

export interface SimLoadout {
  readonly runModifiers: SimRunModifiers;
  readonly shieldPct: number;
  readonly radiusPct: number;
  readonly tagParams: readonly TagParamEffect[];
}

export function resolveLoadout(setup: SimSetup): SimLoadout {
  const manuals = manualEffects(setup.manualIds);
  return {
    runModifiers:
      setup.runModifiers ??
      runModifierTotals([...manuals, ...relicEffects(setup.relicId)]),
    shieldPct: setup.shieldPct ?? 0,
    radiusPct: setup.radiusPct ?? 0,
    tagParams: manuals.filter((effect) => effect.kind === "tagParam"),
  };
}

export function resolveSkillParams(
  slot: SkillSlot<ActiveSkillDefinition>,
  effects: readonly TagParamEffect[],
): void {
  for (let index = 0; index < SKILL_PARAMS.length; index += 1) {
    slot.params[SKILL_PARAMS[index]!] = 0;
  }
  const tags = slot.definition.formFor?.(slot).tags ?? slot.tags;
  for (let index = 0; index < effects.length; index += 1) {
    const { tag, param, value } = effects[index]!;
    if (tags.includes(tag)) slot.params[param] += value;
  }
}
