import { SECTS, type SectId } from "../../contracts/skills.ts";
import type { RunHistoryEntry } from "../../contracts/storage.ts";
import {
  durationText,
  playedSeconds,
  sectName,
} from "./runSummaryVm.ts";

export interface RecordsVm {
  readonly runs: number;
  readonly wins: number;
  readonly winRate: number;
  readonly fastest: readonly {
    readonly sectId: SectId;
    readonly sectName: string;
    readonly time: string | null;
  }[];
}

export function recordsVm(runs: readonly RunHistoryEntry[]): RecordsVm {
  const wins = runs.filter((run) => run.victory);
  return {
    runs: runs.length,
    wins: wins.length,
    winRate: runs.length > 0 ? wins.length / runs.length : 0,
    fastest: SECTS.map((sectId) => {
      const times = wins
        .filter((run) => run.sectId === sectId)
        .map((run) => playedSeconds(run.waveResults));
      return {
        sectId,
        sectName: sectName(sectId),
        time: times.length > 0 ? durationText(Math.min(...times)) : null,
      };
    }),
  };
}
