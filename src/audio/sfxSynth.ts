import { SFX_SPECS } from "./sfxSpecs.ts";
import { addTone, SAMPLE_RATE, softClip, type Tone } from "./synth/tone.ts";
import type { SfxId } from "./types.ts";

type Extra = Partial<Omit<Tone, "wave" | "freq" | "at" | "length" | "gain">>;

function tone(
  wave: Tone["wave"],
  freq: number,
  at: number,
  length: number,
  gain: number,
  extra: Extra = {},
): Tone {
  return { wave, freq, at, length, gain, ...extra };
}

function chime(
  notes: readonly number[],
  spacing: number,
  length: number,
  gain: number,
): Tone[] {
  return notes.flatMap((freq, index) => [
    tone("sine", freq, index * spacing, length, gain),
    tone("triangle", freq * 2, index * spacing, length * 0.6, gain * 0.25),
  ]);
}

const SFX_TONES: Readonly<Record<SfxId, readonly Tone[]>> = {
  telegraph: [
    tone("triangle", 370, 0, 0.24, 0.45, { endFreq: 415, decay: 1 }),
    tone("triangle", 494, 0.22, 0.32, 0.5, { endFreq: 554, decay: 1 }),
    tone("square", 247, 0.22, 0.3, 0.12),
  ],
  bossPhase: [
    tone("sine", 98, 0, 1.4, 0.55, { vibrato: 0.01 }),
    tone("sine", 147.5, 0, 1.2, 0.3),
    tone("sine", 233, 0, 0.9, 0.22),
    tone("noise", 1, 0, 0.35, 0.35, { smooth: 0.8, decay: 3 }),
  ],
  lowHp: [
    tone("sine", 82, 0, 0.2, 0.7, { endFreq: 48 }),
    tone("triangle", 164, 0, 0.12, 0.25, { endFreq: 96 }),
    tone("sine", 74, 0.24, 0.3, 0.6, { endFreq: 42 }),
    tone("triangle", 148, 0.24, 0.14, 0.2, { endFreq: 84 }),
  ],
  shieldBreak: [
    tone("noise", 1, 0, 0.3, 0.5, { smooth: 0.1, decay: 3 }),
    tone("square", 940, 0, 0.45, 0.22, { endFreq: 180 }),
    tone("sine", 2350, 0.03, 0.57, 0.18, { endFreq: 1500 }),
  ],
  heroDied: [
    tone("triangle", 392, 0, 0.6, 0.35, { vibrato: 0.012 }),
    tone("triangle", 311, 0.3, 0.6, 0.35, { vibrato: 0.012 }),
    tone("triangle", 262, 0.6, 1, 0.4, { vibrato: 0.015, decay: 1.5 }),
    tone("sine", 65, 0, 1.6, 0.45),
  ],
  levelUp: chime([523, 587, 659, 784, 1047], 0.09, 0.42, 0.26),
  dropCommon: chime([523, 659], 0.07, 0.18, 0.25),
  dropRare: chime([659, 880, 1175], 0.09, 0.36, 0.25),
  dropLegendary: [
    ...chime([784, 988, 1175, 1568], 0.12, 1.1, 0.2),
    tone("sine", 392, 0, 1.6, 0.2, { vibrato: 0.006, decay: 1.5 }),
    tone("sine", 2349, 0.48, 1.1, 0.1, { vibrato: 0.008 }),
  ],
  shopBuy: [
    tone("triangle", 988, 0, 0.1, 0.35),
    tone("triangle", 1319, 0.08, 0.22, 0.35),
  ],
  forgeEnhance: [
    tone("noise", 1, 0, 0.08, 0.45, { smooth: 0.3 }),
    tone("sine", 520, 0, 0.25, 0.3),
    tone("sine", 1383, 0, 0.2, 0.2),
    tone("noise", 1, 0.2, 0.08, 0.5, { smooth: 0.3 }),
    tone("sine", 640, 0.2, 0.4, 0.32),
    tone("sine", 2210, 0.2, 0.35, 0.18),
  ],
  gemSocket: [
    tone("sine", 1568, 0, 0.3, 0.28, { endFreq: 1760 }),
    tone("sine", 2093, 0.1, 0.4, 0.25),
    tone("triangle", 784, 0.1, 0.3, 0.15),
  ],
  gold: [
    tone("sine", 1319, 0, 0.08, 0.3),
    tone("sine", 1976, 0.04, 0.12, 0.22),
  ],
  uiTest: [
    tone("sine", 660, 0, 0.22, 0.3),
    tone("sine", 990, 0.06, 0.16, 0.2),
  ],
  waveStart: [
    tone("sine", 140, 0, 0.22, 0.55, { endFreq: 70 }),
    tone("noise", 1, 0, 0.05, 0.3, { smooth: 0.6 }),
    tone("triangle", 392, 0.02, 0.18, 0.18),
  ],
  crit: [
    tone("noise", 1, 0, 0.07, 0.35, { smooth: 0.15 }),
    tone("triangle", 880, 0, 0.2, 0.32, { endFreq: 1320 }),
  ],
  kill: [
    tone("sine", 300, 0, 0.24, 0.4, { endFreq: 60 }),
    tone("noise", 1, 0, 0.14, 0.28, { smooth: 0.7 }),
  ],
  hit: [
    tone("noise", 1, 0, 0.06, 0.3, { smooth: 0.45 }),
    tone("sine", 230, 0, 0.11, 0.3, { endFreq: 110 }),
  ],
};

export function renderSfx(id: SfxId): Float32Array<ArrayBuffer> {
  const length = Math.round((SFX_SPECS[id].durationMs / 1000) * SAMPLE_RATE);
  const samples = new Float32Array(length);
  for (const layer of SFX_TONES[id]) addTone(samples, layer);
  return softClip(samples);
}
