import { ELEMENTS } from "../../contracts/elements.ts";
import type { DamageSource } from "../../contracts/run.ts";
import type { SimRuntime } from "../state.ts";
import { mitigatedHeroDamage } from "./strikes.ts";

export const HIT_GRACE_SECONDS = 0.45;

function notifyBuffs(rt: SimRuntime, amount: number): void {
  const { buffs } = rt.skillBar;
  for (let index = 0; index < buffs.length; index += 1) {
    const slot = buffs[index]!;
    if (slot.remainingSeconds > 0) {
      slot.definition.onHeroDamaged?.(slot, amount);
    }
  }
}

export function damageHeroFrom(
  rt: SimRuntime,
  amount: number,
  elementIndex: number,
  sourceUid: number,
  sourceKind: number,
  source: DamageSource,
): boolean {
  const { hero } = rt.snapshot;
  if (rt.status !== "running" || hero.invulnerable) return false;
  if (rt.heroMotion.hitGraceSeconds > 0) return false;
  rt.heroMotion.hitGraceSeconds = HIT_GRACE_SECONDS;
  const total = mitigatedHeroDamage(rt, amount, ELEMENTS[elementIndex]!);
  const absorbed = Math.min(hero.shield, total);
  const hpBefore = hero.hp;
  hero.shield -= absorbed;
  rt.lotusShield = Math.max(0, rt.lotusShield - absorbed);
  hero.hp = Math.max(0, hero.hp - (total - absorbed));
  notifyBuffs(rt, total);
  const event = rt.events.emit("heroDamaged");
  event.amount = total - absorbed;
  event.absorbedByShield = absorbed;
  event.sourceUid = sourceUid;
  event.source = source;
  const shieldBroken = absorbed > 0 && hero.shield <= 0;
  if (shieldBroken) rt.events.emit("heroShieldBroken");
  if (hero.hp <= 0) {
    rt.status = "defeated";
    rt.events.emit("heroDied").killedBy =
      rt.hostileKinds[sourceKind] ?? null;
    return true;
  }
  rt.legendary.onHeroDamaged(hpBefore - hero.hp, shieldBroken);
  return true;
}

export function payHealthShare(rt: SimRuntime, share: number): void {
  const { hero } = rt.snapshot;
  if (hero.hp <= 1) return;
  hero.hp = Math.max(1, hero.hp - hero.hp * share);
}

export function healHero(rt: SimRuntime, amount: number): void {
  const { hero } = rt.snapshot;
  const healed = Math.min(amount, hero.maxHp - hero.hp);
  if (healed <= 0 || hero.hp <= 0) return;
  hero.hp += healed;
  rt.events.emit("heroHealed").amount = healed;
}
