import { SAMPLE_RATE } from "./synth/tone.ts";

export function toAudioBuffer(
  context: AudioContext,
  samples: Float32Array<ArrayBuffer>,
): AudioBuffer {
  const buffer = context.createBuffer(1, samples.length, SAMPLE_RATE);
  buffer.copyToChannel(samples, 0);
  return buffer;
}
