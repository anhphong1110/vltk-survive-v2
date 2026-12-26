import { ELEMENTS, type ElementId } from "../../contracts/elements.ts";
import type { SkillTag } from "../../contracts/skills.ts";
import { dealDirect } from "../combat/strikes.ts";
import type { DotColumns } from "../pools/dotColumns.ts";
import type { SimRuntime } from "../state.ts";
import { REACTIVE_CAST } from "./casts.ts";

const CLOCK_EPSILON = 1e-6;
const NO_TAGS: readonly SkillTag[] = [];

export interface DotSpec {
  readonly seconds: number;
  readonly tickSeconds: number;
  readonly damagePct: number;
}

export function applyDot(
  rt: SimRuntime,
  dot: DotColumns,
  slot: number,
  spec: DotSpec,
  hitDamage: number,
  skillIndex: number,
  element: ElementId,
): void {
  const ticks = Math.round(spec.seconds / spec.tickSeconds);
  if (dot.ticks[slot] === 0) dot.timer[slot] = spec.tickSeconds;
  dot.ticks[slot] = ticks;
  dot.damage[slot] = (hitDamage * spec.damagePct) / ticks;
  dot.skill[slot] = skillIndex;
  dot.element[slot] = ELEMENTS.indexOf(element);
}

export function tickDot(
  rt: SimRuntime,
  dot: DotColumns,
  tickSeconds: number,
): void {
  const { enemies } = rt;
  for (let slot = 0; slot < enemies.count; slot += 1) {
    if (dot.ticks[slot] === 0 || enemies.hp[slot]! <= 0) continue;
    dot.timer[slot] = dot.timer[slot]! - rt.dt;
    if (dot.timer[slot]! > CLOCK_EPSILON) continue;
    dot.timer[slot] = dot.timer[slot]! + tickSeconds;
    dot.ticks[slot] = dot.ticks[slot]! - 1;
    const source = rt.storedSource(
      dot.skill[slot]!,
      dot.damage[slot]!,
      dot.element[slot]!,
      NO_TAGS,
    );
    rt.activeCast = REACTIVE_CAST;
    dealDirect(rt, slot, source.damage, source);
    rt.activeCast = 0;
  }
}
