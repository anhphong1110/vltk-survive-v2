import { ELEMENTS, type ElementId } from "../../contracts/elements.ts";
import { BOSS_SPECS } from "../../contracts/enemies.ts";
import type {
  BossSpec,
  EnemySpec,
  HostileAttackSpec,
  PartnerEnrageSpec,
} from "../../data/schema.ts";
import type { SimContext } from "../definitions.ts";
import { MAX_HOSTILE_ATTACKS } from "../pools/enemyPool.ts";

export const ACTION = {
  idle: 0,
  windup: 1,
  recovery: 2,
  lunge: 3,
  transition: 4,
  retreat: 5,
} as const;

export interface HostilePhase {
  readonly attackIndices: readonly number[];
  readonly moveSpeedMultiplier: number;
  readonly cooldownMultiplier: number;
  readonly transitionSeconds: number;
  readonly transitionDamageCapPct: number;
  readonly elementIndex: number;
  readonly approachRange: number;
}

export interface HostileProfile {
  readonly attacks: readonly HostileAttackSpec[];
  readonly bodies: readonly (readonly HostilePhase[])[];
  readonly preferredDistance: number;
  readonly contactDamageMultiplier: number;
  readonly partnerEnrage: PartnerEnrageSpec | null;
  readonly flankRadians: number;
  readonly retreatSeconds: number;
  readonly stunBreaksCharge: boolean;
}

interface PhaseInput {
  readonly element: ElementId;
  readonly attackIds: readonly string[];
  readonly moveSpeedMultiplier: number;
  readonly cooldownMultiplier: number;
  readonly transitionSeconds: number;
  readonly transitionDamageCapPct?: number;
}

function createPhase(
  attacks: readonly HostileAttackSpec[],
  input: PhaseInput,
): HostilePhase {
  const attackIndices = input.attackIds.map((id) => {
    const index = attacks.findIndex((attack) => attack.id === id);
    if (index < 0) throw new Error(`Unknown hostile attack: ${id}`);
    return index;
  });
  return {
    attackIndices,
    moveSpeedMultiplier: input.moveSpeedMultiplier,
    cooldownMultiplier: input.cooldownMultiplier,
    transitionSeconds: input.transitionSeconds,
    transitionDamageCapPct: input.transitionDamageCapPct ?? 0,
    elementIndex: ELEMENTS.indexOf(input.element),
    approachRange: Math.min(
      ...attackIndices.map((index) => attacks[index]!.range),
    ),
  };
}

function checkAttackCount(attacks: readonly HostileAttackSpec[]): void {
  if (attacks.length > MAX_HOSTILE_ATTACKS) {
    throw new RangeError(`Too many hostile attacks: ${attacks.length}`);
  }
}

export function createEnemyProfile(spec: EnemySpec): HostileProfile {
  checkAttackCount(spec.attacks);
  const onlyPhase: PhaseInput = {
    element: spec.element,
    attackIds: spec.attacks.map((attack) => attack.id),
    moveSpeedMultiplier: 1,
    cooldownMultiplier: 1,
    transitionSeconds: 0,
  };
  return {
    attacks: spec.attacks,
    bodies: [[createPhase(spec.attacks, onlyPhase)]],
    preferredDistance: spec.preferredDistance,
    contactDamageMultiplier: spec.contactDamageMultiplier,
    partnerEnrage: null,
    flankRadians: spec.hitAndRun?.flankRadians ?? 0,
    retreatSeconds: spec.hitAndRun?.retreatSeconds ?? 0,
    stunBreaksCharge: spec.stunBreaksCharge ?? false,
  };
}

function bodyPhases(spec: BossSpec, body: number): HostilePhase[] {
  const partnerElement = BOSS_SPECS[spec.id].partnerElement;
  return spec.phases.map((phase) =>
    createPhase(spec.attacks, {
      ...phase,
      element:
        body === 1 && partnerElement !== null ? partnerElement : phase.element,
      attackIds: phase.attackIds.filter((id) => {
        const attack = spec.attacks.find((entry) => entry.id === id);
        return attack?.body == null || attack.body === body;
      }),
    }),
  );
}

export function createBossProfile(spec: BossSpec): HostileProfile {
  checkAttackCount(spec.attacks);
  return {
    attacks: spec.attacks,
    bodies: Array.from({ length: spec.bodyCount }, (_, body) =>
      bodyPhases(spec, body),
    ),
    preferredDistance: 0,
    contactDamageMultiplier: spec.contactDamageMultiplier,
    partnerEnrage: spec.partnerEnrage,
    flankRadians: 0,
    retreatSeconds: 0,
    stunBreaksCharge: false,
  };
}

export function phaseOf(
  ctx: SimContext,
  profile: HostileProfile,
  slot: number,
): HostilePhase {
  const { bodyIndex, bossPhase } = ctx.enemies;
  return profile.bodies[bodyIndex[slot]!]![bossPhase[slot]!]!;
}

export function activeAttack(
  ctx: SimContext,
  profile: HostileProfile,
  slot: number,
): HostileAttackSpec {
  return profile.attacks[ctx.enemies.actionAttack[slot]!]!;
}
