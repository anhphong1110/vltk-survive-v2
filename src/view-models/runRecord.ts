import type { CodexSave, RunHistoryEntry } from "../contracts/storage.ts";
import type { Run } from "../sim/run.ts";

function merged<T>(known: readonly T[], found: readonly T[]): T[] {
  return [...new Set([...known, ...found])];
}

export function mergeCodex(codex: CodexSave, run: Run): CodexSave {
  const { encounteredHostiles = [] } = run.state();
  const killer = run.defeatedBy === null ? [] : [run.defeatedBy];
  const { activeSkills, buffSkills } = run.hero;
  const learned = [...activeSkills, ...buffSkills].map(
    (skill) => skill.skillId,
  );
  return {
    hostiles: merged(codex.hostiles, [...encounteredHostiles, ...killer]),
    gear: merged(
      codex.gear,
      run.inventory.gear.map((item) => item.defId),
    ),
    skills: merged(codex.skills, learned),
    events: merged(codex.events, run.journey.seenEvents),
  };
}

export function historyEntry(run: Run, finishedAtMs: number): RunHistoryEntry {
  const { gear, equipped, slotEnhance } = run.inventory;
  const { activeSkills, buffSkills } = run.hero;
  const { fatalWave } = run;
  return {
    ...(fatalWave && {
      defeatedStage: { wave: fatalWave.wave, seconds: fatalWave.seconds },
    }),
    finishedAtMs,
    seed: run.seed,
    sectId: run.hero.sectId,
    victory: run.phase === "victory",
    waveReached: run.wave,
    equipped,
    gear,
    slotEnhance,
    waveResults: [...run.waveResults],
    skills: [
      ...activeSkills.map(({ skillId, level, variantId }) => ({
        skillId,
        level,
        variantId,
      })),
      ...buffSkills.map(({ skillId, level }) => ({ skillId, level })),
    ],
  };
}
