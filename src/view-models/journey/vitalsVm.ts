import type { Run } from "../../sim/run.ts";

export interface VitalsVm {
  readonly hp: number;
  readonly maxHp: number;
  readonly gold: number;
}

export function vitalsVm(run: Run): VitalsVm {
  return {
    hp: Math.ceil(run.hero.hp),
    maxHp: Math.round(run.maxHp),
    gold: run.gold,
  };
}

export function maxHpDelta(run: Run, flatBonus: number): number {
  const { boons } = run.journey;
  const next = run.maxHpWith({ ...boons, maxHp: boons.maxHp + flatBonus });
  return Math.round(next - run.maxHp);
}
