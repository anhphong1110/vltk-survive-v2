import type { ElementId } from "./elements.ts";
import type { AffixId, BossId, HostileKindId } from "./enemies.ts";
import type { LegendaryEffectId } from "./gear.ts";
import type { DamageSource } from "./run.ts";
import type { BuffSkillId, SkillId, SkillPhase } from "./skills.ts";

export const PICKUP_KINDS = ["xp", "gold", "gear"] as const;
export type PickupKind = (typeof PICKUP_KINDS)[number];

export type SimEvent =
  | {
      readonly type: "enemySpawned";
      readonly enemyUid: number;
      readonly kindId: HostileKindId;
      readonly x: number;
      readonly z: number;
    }
  | {
      readonly type: "enemyDamaged";
      readonly enemyUid: number;
      readonly amount: number;
      readonly critical: boolean;
      readonly element: ElementId;
      readonly skillId: SkillId | null;
      readonly x: number;
      readonly z: number;
    }
  | {
      readonly type: "enemyKilled";
      readonly enemyUid: number;
      readonly kindId: HostileKindId;
      readonly elite: boolean;
      readonly x: number;
      readonly z: number;
    }
  | {
      readonly type: "affixTriggered";
      readonly enemyUid: number;
      readonly affixId: AffixId;
      readonly x: number;
      readonly z: number;
    }
  | {
      readonly type: "bossPhaseChanged";
      readonly enemyUid: number;
      readonly bossId: BossId;
      readonly phaseIndex: number;
      readonly element: ElementId;
    }
  | {
      readonly type: "telegraphStarted";
      readonly telegraphUid: number;
      readonly sourceUid: number;
      readonly durationSeconds: number;
      readonly x: number;
      readonly z: number;
    }
  | {
      readonly type: "telegraphResolved";
      readonly telegraphUid: number;
      readonly hitHero: boolean;
      readonly x: number;
      readonly z: number;
    }
  | {
      readonly type: "skillPhaseStarted";
      readonly skillId: SkillId;
      readonly phase: SkillPhase;
      readonly x: number;
      readonly z: number;
      readonly facingRadians: number;
      readonly targetX: number;
      readonly targetZ: number;
      readonly radiusScale: number;
      readonly coneHalfAngleRadians: number;
      readonly range: number;
    }
  | {
      readonly type: "skillStrikeLanded";
      readonly skillId: SkillId;
      readonly x: number;
      readonly z: number;
      readonly radiusScale: number;
    }
  | {
      readonly type: "buffStarted";
      readonly skillId: BuffSkillId;
      readonly radiusScale: number;
    }
  | { readonly type: "buffEnded"; readonly skillId: BuffSkillId }
  | {
      readonly type: "legendaryTriggered";
      readonly effectId: LegendaryEffectId;
      readonly x: number;
      readonly z: number;
    }
  | { readonly type: "heroDashed"; readonly x: number; readonly z: number }
  | {
      readonly type: "heroDamaged";
      readonly amount: number;
      readonly absorbedByShield: number;
      readonly sourceUid: number;
      readonly source: DamageSource;
    }
  | { readonly type: "heroHealed"; readonly amount: number }
  | { readonly type: "heroShieldBroken" }
  | { readonly type: "heroDied"; readonly killedBy: HostileKindId | null }
  | {
      readonly type: "pickupCollected";
      readonly kind: PickupKind;
      readonly rarityIndex: number;
      readonly amount: number;
      readonly x: number;
      readonly z: number;
    }
  | {
      readonly type: "subWaveStarted";
      readonly subWaveIndex: number;
      readonly subWaveCount: number;
      readonly spawnAngleRadians: number;
    }
  | { readonly type: "waveCleared"; readonly clearSeconds: number };

export type SimEventType = SimEvent["type"];

export interface SimEventQueue {
  readonly length: number;
  at(index: number): SimEvent;
}
