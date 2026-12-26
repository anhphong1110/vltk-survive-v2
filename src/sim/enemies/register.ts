import { B12_BOSSES } from "../../data/bosses/b12.ts";
import { ZONE12_ENEMIES } from "../../data/enemies/zone12.ts";
import type { BossSpec, EnemySpec } from "../../data/schema.ts";
import type { BossDefinition, EnemyDefinition } from "../definitions.ts";
import type {
  BossRegistry,
  EnemyRegistry,
  SimContent,
} from "../registries.ts";
import { createHostileBehavior } from "./behavior.ts";
import { enterBossPhase } from "./boss.ts";
import { createBossProfile, createEnemyProfile } from "./profile.ts";

export function createEnemyFromSpec(spec: EnemySpec): EnemyDefinition {
  return {
    id: spec.id,
    archetype: spec.archetype,
    element: spec.element,
    radius: spec.radius,
    moveSpeed: spec.moveSpeed,
    armor: spec.armor,
    xpReward: spec.xpReward,
    firstWave: spec.firstWave,
    lastWave: spec.lastWave,
    spawnWeight: spec.spawnWeight,
    hpWeight: spec.hpWeight,
    behavior: createHostileBehavior(createEnemyProfile(spec)),
  };
}

export function createBossFromSpec(spec: BossSpec): BossDefinition {
  const profile = createBossProfile(spec);
  return {
    id: spec.id,
    element: spec.phases[0]!.element,
    radius: spec.radius,
    moveSpeed: spec.moveSpeed,
    armor: spec.armor,
    xpReward: spec.xpReward,
    phaseThresholds: spec.phaseThresholds,
    behavior: createHostileBehavior(profile),
    onPhaseChange(ctx, slot, phaseIndex, previousPhaseIndex) {
      enterBossPhase(ctx, slot, profile, phaseIndex, previousPhaseIndex);
    },
  };
}

export function registerZone12Enemies(registry: EnemyRegistry): EnemyRegistry {
  for (const spec of ZONE12_ENEMIES) {
    registry.register(createEnemyFromSpec(spec));
  }
  return registry;
}

export function registerBossesB12(registry: BossRegistry): BossRegistry {
  for (const spec of B12_BOSSES) {
    registry.register(createBossFromSpec(spec));
  }
  return registry;
}

export function registerZone12Content(content: SimContent): SimContent {
  registerZone12Enemies(content.enemies);
  registerBossesB12(content.bosses);
  return content;
}
