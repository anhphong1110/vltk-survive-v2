import type { TelegraphShape } from "../../contracts/combat.ts";
import type {
  BossAttackSpec,
  GroundFieldSpec,
  HostileDelivery,
  TelegraphSpec,
} from "../schema.ts";

export function selfTelegraph(
  shape: TelegraphShape,
  durationSeconds: number,
  count = 1,
  staggerSeconds = 0,
): TelegraphSpec {
  return {
    shape,
    durationSeconds,
    anchor: "self",
    count,
    staggerSeconds,
  };
}

export function targetCircles(
  radius: number,
  durationSeconds: number,
  count: number,
  staggerSeconds: number,
): TelegraphSpec {
  return {
    shape: { kind: "circle", radius },
    durationSeconds,
    anchor: "target",
    count,
    staggerSeconds,
  };
}

export function lingeringField(
  field: GroundFieldSpec,
): HostileDelivery {
  return { kind: "field", ...field };
}

export function attack(
  id: string,
  name: string,
  [range, cooldownSeconds, recoverySeconds]: readonly [number, number, number],
  damageMultiplier: number,
  telegraph: TelegraphSpec,
  delivery: HostileDelivery = { kind: "impact" },
  body: BossAttackSpec["body"] = null,
): BossAttackSpec {
  return {
    id,
    name,
    range,
    cooldownSeconds,
    recoverySeconds,
    damageMultiplier,
    telegraph,
    delivery,
    body,
  };
}
