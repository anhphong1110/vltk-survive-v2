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

function raiseToXpFloor(
  progress: XpProgress,
  floorXp: number,
  eventLevels: number,
): XpProgress {
  const earned = { level: progress.level - eventLevels, xp: progress.xp };
  const shortfall = floorXp - totalXpAtLevel(earned.level) - earned.xp;
  if (shortfall <= 0) return progress;
  const raised = addXp(earned, shortfall);
  return { level: raised.level + eventLevels, xp: raised.xp };
}

export function grantProgressionFloor(
  wave: number,
  progress: XpProgress,
  goldEarned: number,
  eventLevels = 0,
): FloorGrant {
  const floor = cumulativeFloor(wave);
  return {
    progress: raiseToXpFloor(progress, floor.xp, eventLevels),
    gold: Math.max(0, floor.gold - goldEarned),
  };
}
