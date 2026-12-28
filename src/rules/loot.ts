import { ELEMENTS } from "../contracts/elements.ts";
import {
  gemId,
  type GearInstance,
  type GearRarity,
  type GearSlot,
  type GemTier,
  type ManualId,
} from "../contracts/gear.ts";
import type { HeroState } from "../contracts/hero.ts";
import { createRng, type Rng } from "../contracts/rng.ts";
import type { RunState } from "../contracts/run.ts";
import { zoneOfWave } from "../contracts/waves.ts";
import { isManualEligible, skillTagsOf } from "../data/gear/manualDraw.ts";
import { MANUAL_SPECS } from "../data/gear/manuals.ts";
import type { TomeSpec } from "../data/schema.ts";
import { ALL_SKILL_SPECS } from "../data/skills/catalog.ts";
import { socketCount } from "./economy.ts";
import {
  DROPPABLE_TEMPLATES,
  equippedLegendaryEffects,
} from "./gearInventory.ts";
import { pickUniform, pickWeighted } from "./shopStock.ts";

export interface Rolled<T> {
  readonly value: T;
  readonly state: RunState;
}

export function rollEvent<T>(
  state: RunState,
  roll: (rng: Rng) => T,
): Rolled<T> {
  const rng = createRng(state.rng.event);
  const value = roll(rng);
  return {
    value,
    state: { ...state, rng: { ...state.rng, event: rng.snapshot() } },
  };
}

function gearTemplatesFor(
  state: RunState,
  rarity: GearRarity,
  slot: GearSlot | null,
) {
  const worn = equippedLegendaryEffects(state);
  return DROPPABLE_TEMPLATES.filter(
    (template) =>
      template.rarities.includes(rarity) &&
      (slot === null || template.slot === slot) &&
      (template.legendaryEffectId === null ||
        !worn.has(template.legendaryEffectId)),
  );
}

export function rollGear(
  state: RunState,
  rarity: GearRarity,
  slot: GearSlot | null,
): Rolled<GearInstance> {
  const available = gearTemplatesFor(state, rarity, slot);
  const granted: GearRarity = available.length > 0 ? rarity : "rare";
  const templates =
    available.length > 0 ? available : gearTemplatesFor(state, granted, slot);
  const rolled = rollEvent(state, (rng) => {
    const template = pickWeighted(rng, templates, (t) => t.dropWeight);
    const element = pickUniform(rng, ELEMENTS);
    const sockets = socketCount(granted, zoneOfWave(state.wave));
    return {
      instanceId: state.nextGearInstanceId,
      defId: template.defId,
      slot: template.slot,
      rarity: granted,
      element,
      sockets: Array.from({ length: sockets }, () => null),
    };
  });
  return {
    value: rolled.value,
    state: {
      ...rolled.state,
      nextGearInstanceId: state.nextGearInstanceId + 1,
    },
  };
}

export function rollGem(state: RunState, tier: GemTier) {
  return rollEvent(state, (rng) => gemId(pickUniform(rng, ELEMENTS), tier));
}

function equippedTags(hero: HeroState) {
  const equipped = new Set<string>(
    [...hero.activeSkills, ...hero.buffSkills].map((skill) => skill.skillId),
  );
  return skillTagsOf(
    ALL_SKILL_SPECS.filter((spec) => equipped.has(spec.id)),
    hero.activeSkills.flatMap((skill) => skill.variantId ?? []),
  );
}

export function eligibleManuals(state: RunState): readonly TomeSpec[] {
  const tags = equippedTags(state.hero);
  const unowned = MANUAL_SPECS.filter(
    (manual) => !state.manualIds.includes(manual.id),
  );
  const matching = unowned.filter((manual) => isManualEligible(manual, tags));
  return matching.length > 0 ? matching : unowned;
}

export function rollManual(state: RunState): Rolled<ManualId> {
  const pool = eligibleManuals(state);
  return rollEvent(
    state,
    (rng) => pickWeighted(rng, pool, (manual) => manual.offerWeight).id,
  );
}
