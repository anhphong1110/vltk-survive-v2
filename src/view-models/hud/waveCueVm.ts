import { ALL_BOSSES } from "../../data/roster.ts";
import type { Run } from "../../sim/run.ts";

export type WaveCueTone = "normal" | "elite" | "boss";

export interface WaveCueVm {
  serial: number;
  label: string;
  tone: WaveCueTone;
  screenAngle: number;
  sim: Run["sim"] | null;
}

export interface SubWaveAnnouncement {
  readonly subWaveIndex: number;
  readonly subWaveCount: number;
}

export function createWaveCueVm(): WaveCueVm {
  return { serial: 0, label: "", tone: "normal", screenAngle: 0, sim: null };
}

function toneOf(run: Run): WaveCueTone {
  const { morphology } = run.waveSpec;
  if (morphology === "boss") return "boss";
  return morphology === "elite" ? "elite" : "normal";
}

function labelOf(
  run: Run,
  tone: WaveCueTone,
  { subWaveIndex, subWaveCount }: SubWaveAnnouncement,
): string {
  if (tone === "boss") {
    const boss = ALL_BOSSES.find((entry) => entry.wave === run.wave);
    return boss ? `Trùm · ${boss.name}` : "Trùm";
  }
  const label = `Đợt ${subWaveIndex + 1}/${subWaveCount}`;
  return tone === "elite" ? `${label} · Tinh Anh` : label;
}

export function writeWaveCue(
  cue: WaveCueVm,
  run: Run,
  announcement: SubWaveAnnouncement,
  screenAngle: number,
): void {
  cue.serial += 1;
  cue.tone = toneOf(run);
  cue.label = labelOf(run, cue.tone, announcement);
  cue.screenAngle = screenAngle;
  cue.sim = run.sim;
}
