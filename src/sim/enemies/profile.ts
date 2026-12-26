import { ELEMENTS, type ElementId } from "../../contracts/elements.ts";
import type {
  BossSpec,
  EnemySpec,
  HostileAttackSpec,
} from "../../data/schema.ts";
import type { SimContext } from "../definitions.ts";
import { MAX_HOSTILE_ATTACKS } from "../pools/enemyPool.ts";

export const ACTION = {
  idle: 0,
  windup: 1,
  recovery: 2,
  lunge: 3,
  transition: 4,
} as const;

export interface HostilePhase {
  readonly attackIndices: readonly number[];
  readonly moveSpeedMultiplier: number;
  readonly cooldownMultiplier: number;
  readonly transitionSeconds: number;
  readonly elementIndex: number;
  readonly approachRange: number;
}

export interface HostileProfile {
  readonly attacks: readonly HostileAttackSpec[];
  readonly phases: readonly HostilePhase[];
  readonly preferredDistance: number;
  readonly contactDamageMultiplier: number;
}

interface PhaseInput {
  readonly element: ElementId;
  readonly attackIds: readonly string[];
  readonly moveSpeedMultiplier: number;
  readonly cooldownMultiplier: number;
  readonly transitionSeconds: number;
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
  attackIndices.sort(
    (left, right) =>
      attacks[right]!.cooldownSeconds - attacks[left]!.cooldownSeconds,
  );
  return {
    attackIndices,
    moveSpeedMultiplier: input.moveSpeedMultiplier,
    cooldownMultiplier: input.cooldownMultiplier,
    transitionSeconds: input.transitionSeconds,
    elementIndex: ELEMENTS.indexOf(input.element),
    approachRange: Math.min(
      ...attackIndices.map((index) => attacks[index]!.range),
    ),
  };
}

function createProfile(
  attacks: readonly HostileAttackSpec[],
  phases: readonly PhaseInput[],
  preferredDistance: number,
  contactDamageMultiplier: number,
): HostileProfile {
  if (attacks.length > MAX_HOSTILE_ATTACKS) {
    throw new RangeError(`Too many hostile attacks: ${attacks.length}`);
  }
  return {
    attacks,
    phases: phases.map((phase) => createPhase(attacks, phase)),
    preferredDistance,
    contactDamageMultiplier,
  };
}

export function createEnemyProfile(spec: EnemySpec): HostileProfile {
  const onlyPhase: PhaseInput = {
    element: spec.element,
    attackIds: spec.attacks.map((attack) => attack.id),
    moveSpeedMultiplier: 1,
    cooldownMultiplier: 1,
    transitionSeconds: 0,
  };
  return createProfile(
    spec.attacks,
    [onlyPhase],
    spec.preferredDistance,
    spec.contactDamageMultiplier,
  );
}

export function createBossProfile(spec: BossSpec): HostileProfile {
  return createProfile(
    spec.attacks,
    spec.phases,
    0,
    spec.contactDamageMultiplier,
  );
}

export function phaseOf(
  ctx: SimContext,
  profile: HostileProfile,
  slot: number,
): HostilePhase {
  return profile.phases[ctx.enemies.bossPhase[slot]!]!;
}

export function activeAttack(
  ctx: SimContext,
  profile: HostileProfile,
  slot: number,
): HostileAttackSpec {
  return profile.attacks[ctx.enemies.actionAttack[slot]!]!;
}
