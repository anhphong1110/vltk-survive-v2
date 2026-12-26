import type { WaveSpec } from "../../contracts/sim.ts";
import type { WaveMorphology } from "../../contracts/waves.ts";
import type { WaveTableSpec } from "../../data/schema/waves.ts";
import { waveBudget } from "../../rules/waveBudget.ts";

export function defaultMorphology(table: WaveTableSpec): WaveMorphology {
  return table.morphologies.length === 1
    ? table.morphologies[0]!
    : "standard";
}

export function runWaveSpec(
  table: WaveTableSpec,
  morphology: WaveMorphology,
): WaveSpec {
  if (!table.morphologies.includes(morphology)) {
    throw new RangeError(
      `Wave ${table.wave} cannot use morphology: ${morphology}`,
    );
  }
  const budget = waveBudget(table.wave, morphology);
  return table.bossId === null ? { ...budget, roster: table.roster } : budget;
}
