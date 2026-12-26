export const SAMPLE_RATE = 22_050;

export type Waveform = "sine" | "triangle" | "square" | "noise";

export interface Tone {
  readonly wave: Waveform;
  readonly freq: number;
  readonly endFreq?: number;
  readonly at: number;
  readonly length: number;
  readonly gain: number;
  readonly attack?: number;
  readonly decay?: number;
  readonly vibrato?: number;
  readonly smooth?: number;
}

const TAU = Math.PI * 2;
const VIBRATO_HZ = 5.5;

function oscillate(wave: Waveform, phase: number): number {
  const sine = Math.sin(phase);
  if (wave === "triangle") return (2 / Math.PI) * Math.asin(sine);
  if (wave === "square") return sine >= 0 ? 0.6 : -0.6;
  return sine;
}

export function addTone(target: Float32Array, tone: Tone): void {
  const { wave, freq, endFreq = freq, gain, vibrato = 0, smooth = 0 } = tone;
  const { attack = 0.005, decay = 2 } = tone;
  const first = Math.round(tone.at * SAMPLE_RATE);
  const count = Math.round(tone.length * SAMPLE_RATE);
  let phase = 0;
  let noise = 0;
  let seed = 0x2545f491 + first + Math.round(freq);
  for (let index = 0; index < count; index += 1) {
    const time = index / SAMPLE_RATE;
    const progress = index / count;
    const envelope =
      Math.min(1, time / attack) * Math.pow(1 - progress, decay);
    let sample: number;
    if (wave === "noise") {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      const white = seed / 0x80000000 - 1;
      noise += (white - noise) * (1 - smooth);
      sample = noise;
    } else {
      const wobble = 1 + vibrato * Math.sin(TAU * VIBRATO_HZ * time);
      const hz = (freq + (endFreq - freq) * progress) * wobble;
      phase += (TAU * hz) / SAMPLE_RATE;
      sample = oscillate(wave, phase);
    }
    const at = (first + index) % target.length;
    target[at] = target[at]! + sample * envelope * gain;
  }
}

export function addDrone(
  target: Float32Array,
  freq: number,
  gain: number,
  swells: number,
): void {
  const seconds = target.length / SAMPLE_RATE;
  const cycles = Math.round(freq * seconds);
  for (let index = 0; index < target.length; index += 1) {
    const progress = index / target.length;
    const swell = 0.75 + 0.25 * Math.sin(TAU * swells * progress);
    target[index] =
      target[index]! + Math.sin(TAU * cycles * progress) * gain * swell;
  }
}

export function softClip(samples: Float32Array): Float32Array<ArrayBuffer> {
  return Float32Array.from(samples, Math.tanh);
}
