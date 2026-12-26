import {
  ARENA_HALF_WIDTH_SU,
  type SkillPhaseDurations,
  type SkillTag,
} from "../../contracts/index.ts";
import { childPath, type Report } from "./issues.ts";
import {
  between,
  byKind,
  integerBetween,
  nonNegative,
  positive,
  positiveUpTo,
} from "./rules.ts";

export const MAX_PROJECTILE_PIERCE = 7;
const MAX_REPEATS = 12;
const TIMING_EPSILON = 1e-9;

export type SkillDelivery =
  | {
      readonly kind: "chain";
      readonly targets: number;
      readonly jumpRange: number;
      readonly maxHitsPerTarget: number;
    }
  | {
      readonly kind: "nova";
      readonly radius: number;
      readonly pulses: number;
      readonly pulseIntervalSeconds: number;
      readonly radiusStep: number;
    }
  | {
      readonly kind: "zone";
      readonly radius: number;
      readonly durationSeconds: number;
      readonly tickSeconds: number;
    }
  | {
      readonly kind: "strike";
      readonly radius: number;
      readonly strikes: number;
      readonly strikeIntervalSeconds: number;
      readonly distinctTargets: number;
    }
  | {
      readonly kind: "orbit";
      readonly blades: number;
      readonly orbitRadius: number;
      readonly bladeRadius: number;
      readonly durationSeconds: number;
      readonly tickSeconds: number;
    }
  | {
      readonly kind: "cone";
      readonly radius: number;
      readonly halfAngleRadians: number;
      readonly hits: number;
      readonly hitIntervalSeconds: number;
    }
  | {
      readonly kind: "projectile";
      readonly projectiles: number;
      readonly shotIntervalSeconds: number;
      readonly spreadRadians: number;
      readonly speed: number;
      readonly projectileRadius: number;
      readonly maxDistance: number;
      readonly pierce: number;
    }
  | {
      readonly kind: "boomerang";
      readonly projectiles: number;
      readonly spreadRadians: number;
      readonly speed: number;
      readonly projectileRadius: number;
      readonly maxDistance: number;
      readonly pierce: number;
      readonly hoverHits: number;
      readonly hoverTickSeconds: number;
    }
  | {
      readonly kind: "dash";
      readonly distance: number;
      readonly halfWidth: number;
      readonly passes: number;
      readonly passIntervalSeconds: number;
      readonly trailSeconds: number;
      readonly trailTickSeconds: number;
      readonly trailDamagePct: number;
    };

const distance = positiveUpTo(ARENA_HALF_WIDTH_SU);
const repeats = integerBetween(1, MAX_REPEATS);
const pierce = integerBetween(0, MAX_PROJECTILE_PIERCE);
const spreadRadians = between(0, Math.PI);

export const skillDeliveryRule = byKind<SkillDelivery>({
  chain: { targets: repeats, jumpRange: distance, maxHitsPerTarget: repeats },
  nova: {
    radius: distance,
    pulses: repeats,
    pulseIntervalSeconds: nonNegative,
    radiusStep: nonNegative,
  },
  zone: { radius: distance, durationSeconds: positive, tickSeconds: positive },
  strike: {
    radius: distance,
    strikes: repeats,
    strikeIntervalSeconds: nonNegative,
    distinctTargets: repeats,
  },
  orbit: {
    blades: repeats,
    orbitRadius: distance,
    bladeRadius: distance,
    durationSeconds: positive,
    tickSeconds: positive,
  },
  cone: {
    radius: distance,
    halfAngleRadians: positiveUpTo(Math.PI),
    hits: repeats,
    hitIntervalSeconds: nonNegative,
  },
  projectile: {
    projectiles: repeats,
    shotIntervalSeconds: nonNegative,
    spreadRadians,
    speed: positive,
    projectileRadius: distance,
    maxDistance: distance,
    pierce,
  },
  boomerang: {
    projectiles: repeats,
    spreadRadians,
    speed: positive,
    projectileRadius: distance,
    maxDistance: distance,
    pierce,
    hoverHits: integerBetween(0, MAX_REPEATS),
    hoverTickSeconds: nonNegative,
  },
  dash: {
    distance,
    halfWidth: distance,
    passes: repeats,
    passIntervalSeconds: nonNegative,
    trailSeconds: nonNegative,
    trailTickSeconds: nonNegative,
    trailDamagePct: between(0, 1),
  },
});

export function deliveryAoeRadius(delivery: SkillDelivery): number | null {
  switch (delivery.kind) {
    case "nova":
      return delivery.radius + delivery.radiusStep * (delivery.pulses - 1);
    case "zone":
    case "strike":
    case "cone":
      return delivery.radius;
    case "orbit":
      return delivery.bladeRadius;
    default:
      return null;
  }
}

export function deliveryBurstSeconds(delivery: SkillDelivery): number {
  switch (delivery.kind) {
    case "nova":
      return (delivery.pulses - 1) * delivery.pulseIntervalSeconds;
    case "strike":
      return (delivery.strikes - 1) * delivery.strikeIntervalSeconds;
    case "cone":
      return (delivery.hits - 1) * delivery.hitIntervalSeconds;
    case "projectile":
      return (delivery.projectiles - 1) * delivery.shotIntervalSeconds;
    case "dash":
      return (delivery.passes - 1) * delivery.passIntervalSeconds;
    default:
      return 0;
  }
}

function deliveryReach(delivery: SkillDelivery): number {
  switch (delivery.kind) {
    case "nova":
    case "cone":
      return delivery.radius;
    case "orbit":
      return delivery.orbitRadius + delivery.bladeRadius;
    case "projectile":
    case "boomerang":
      return delivery.maxDistance;
    case "dash":
      return delivery.distance;
    default:
      return Number.POSITIVE_INFINITY;
  }
}

function isPiercing(delivery: SkillDelivery): boolean {
  return (
    delivery.kind === "dash" || ("pierce" in delivery && delivery.pierce > 0)
  );
}

function inspectTags(
  delivery: SkillDelivery,
  tags: readonly SkillTag[],
  path: string,
  report: Report,
): void {
  if (!tags.includes(delivery.kind)) {
    report(path, "contractMismatch", `tags must include ${delivery.kind}`);
  }
  if (tags.includes("pierce") !== isPiercing(delivery)) {
    report(path, "contractMismatch", "pierce tag must match the delivery");
  }
}

function hasInvalidTick(delivery: SkillDelivery): boolean {
  switch (delivery.kind) {
    case "zone":
    case "orbit":
      return delivery.tickSeconds > delivery.durationSeconds;
    case "boomerang":
      return delivery.hoverHits > 0 && delivery.hoverTickSeconds <= 0;
    case "dash":
      return (
        delivery.trailSeconds > 0 &&
        (delivery.trailTickSeconds <= 0 ||
          delivery.trailTickSeconds > delivery.trailSeconds ||
          delivery.trailDamagePct <= 0)
      );
    default:
      return false;
  }
}

export interface DeliveryContext {
  readonly tags: readonly SkillTag[];
  readonly phases: SkillPhaseDurations;
  readonly range: number;
}

export function inspectDelivery(
  delivery: SkillDelivery,
  context: DeliveryContext,
  path: string,
  report: Report,
): void {
  const deliveryPath = childPath(path, "delivery");
  inspectTags(delivery, context.tags, childPath(path, "tags"), report);
  if (hasInvalidTick(delivery)) {
    report(deliveryPath, "invalidPhaseTiming", "tick must fit its duration");
  }
  if (deliveryBurstSeconds(delivery) > context.phases.active + TIMING_EPSILON) {
    report(deliveryPath, "invalidPhaseTiming", "burst exceeds active phase");
  }
  if (deliveryReach(delivery) < context.range) {
    report(deliveryPath, "outOfRange", "delivery cannot reach the cast range");
  }
}
