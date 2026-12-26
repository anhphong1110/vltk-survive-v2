import { ELEMENTS } from "../../contracts/elements.ts";
import type { SimRuntime } from "../state.ts";
import { mitigatedHeroDamage } from "./strikes.ts";

export const HIT_GRACE_SECONDS = 0.45;

export function damageHeroFrom(
  rt: SimRuntime,
  amount: number,
  elementIndex: number,
  sourceUid: number,
  sourceKind: number,
): boolean {
  const { hero } = rt.snapshot;
  if (rt.status !== "running" || hero.invulnerable) return false;
  const motion = rt.heroMotion;
  if (motion.hitGraceSeconds > 0) return false;
  let total = mitigatedHeroDamage(rt, amount, ELEMENTS[elementIndex]!);
  if (motion.damageCapSeconds > 0) {
    total = Math.min(total, motion.damageCapRemaining);
    if (total <= 0) return false;
    motion.damageCapRemaining -= total;
  }
  motion.hitGraceSeconds = HIT_GRACE_SECONDS;
  const absorbed = Math.min(hero.shield, total);
  hero.shield -= absorbed;
  hero.hp = Math.max(0, hero.hp - (total - absorbed));
  const event = rt.events.emit("heroDamaged");
  event.amount = total - absorbed;
  event.absorbedByShield = absorbed;
  event.sourceUid = sourceUid;
  if (absorbed > 0 && hero.shield <= 0) rt.events.emit("heroShieldBroken");
  if (hero.hp <= 0) {
    rt.status = "defeated";
    rt.events.emit("heroDied").killedBy =
      rt.hostileKinds[sourceKind] ?? null;
  }
  return true;
}

export function capHeroDamage(
  rt: SimRuntime,
  amount: number,
  seconds: number,
): void {
  const motion = rt.heroMotion;
  motion.damageCapRemaining =
    motion.damageCapSeconds > 0
      ? Math.min(motion.damageCapRemaining, amount)
      : amount;
  motion.damageCapSeconds = Math.max(motion.damageCapSeconds, seconds);
}

export function healHero(rt: SimRuntime, amount: number): void {
  const { hero } = rt.snapshot;
  const healed = Math.min(amount, hero.maxHp - hero.hp);
  if (healed <= 0 || hero.hp <= 0) return;
  hero.hp += healed;
  rt.events.emit("heroHealed").amount = healed;
}
