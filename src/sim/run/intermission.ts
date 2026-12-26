import {
  addXp,
  HEAL_AFTER_BOSS,
  HEAL_AFTER_WAVE,
  totalXpAtLevel,
  type XpProgress,
} from "../../contracts/hero.ts";
import { isBossWave } from "../../contracts/waves.ts";
import { progressionFloor, type WaveIncome } from "../../rules/economy.ts";

export function intermissionHp(
  wave: number,
  hp: number,
  maxHp: number,
): number {
  const healed = isBossWave(wave) ? HEAL_AFTER_BOSS : HEAL_AFTER_WAVE;
  return Math.min(maxHp, hp + maxHp * healed);
}

export function cumulativeFloor(wave: number): WaveIncome {
  let gold = 0;
  let xp = 0;
  for (let reached = 1; reached <= wave; reached += 1) {
    const floor = progressionFloor(reached);
    gold += floor.gold;
    xp += floor.xp;
  }
  return { gold, xp };
}

export interface FloorGrant {
  readonly progress: XpProgress;
  readonly gold: number;
}

export function grantProgressionFloor(
  wave: number,
  progress: XpProgress,
  goldEarned: number,
): FloorGrant {
  const floor = cumulativeFloor(wave);
  const earnedXp = totalXpAtLevel(progress.level) + progress.xp;
  return {
    progress: addXp(progress, Math.max(0, floor.xp - earnedXp)),
    gold: Math.max(0, floor.gold - goldEarned),
  };
}
