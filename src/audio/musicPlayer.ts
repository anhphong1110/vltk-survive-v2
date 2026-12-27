import { rampGain } from "./ducking.ts";
import { renderMusic } from "./musicSynth.ts";
import { toAudioBuffer } from "./sampleBuffer.ts";
import type { MusicTrackId } from "./types.ts";

export const CROSSFADE_SECONDS = 1.2;

interface LoopBuffers {
  readonly base: AudioBuffer;
  readonly climax: AudioBuffer | null;
}

interface Deck {
  readonly gain: GainNode;
  readonly climaxGain: GainNode;
  readonly sources: AudioBufferSourceNode[];
}

export class MusicPlayer {
  private readonly loops = new Map<MusicTrackId, LoopBuffers>();
  private deck: Deck | null = null;
  private track: MusicTrackId | null = null;
  private climax = false;

  constructor(
    private readonly context: AudioContext,
    private readonly output: AudioNode,
  ) {}

  play(track: MusicTrackId, climax: boolean): void {
    if (track !== this.track) {
      this.crossfade(track, climax);
    } else if (climax !== this.climax && this.deck) {
      rampGain(
        this.deck.climaxGain.gain,
        climax ? 1 : 0,
        this.context.currentTime,
        CROSSFADE_SECONDS,
      );
    }
    this.climax = climax;
  }

  stop(): void {
    for (const source of this.deck?.sources ?? []) source.stop();
    this.deck = null;
    this.track = null;
  }

  preload(track: MusicTrackId): void {
    this.loop(track);
  }

  private crossfade(track: MusicTrackId, climax: boolean): void {
    const now = this.context.currentTime;
    const previous = this.deck;
    if (previous) {
      rampGain(previous.gain.gain, 0, now, CROSSFADE_SECONDS);
      for (const source of previous.sources) {
        source.stop(now + CROSSFADE_SECONDS);
      }
    }
    this.deck = this.startDeck(this.loop(track), climax);
    this.track = track;
  }

  private startDeck(loop: LoopBuffers, climax: boolean): Deck {
    const gain = this.context.createGain();
    const climaxGain = this.context.createGain();
    const now = this.context.currentTime;
    gain.gain.value = 0;
    climaxGain.gain.value = climax ? 1 : 0;
    gain.connect(this.output);
    climaxGain.connect(gain);
    rampGain(gain.gain, 1, now, CROSSFADE_SECONDS);
    const sources = [this.startLoop(loop.base, gain)];
    if (loop.climax) sources.push(this.startLoop(loop.climax, climaxGain));
    return { gain, climaxGain, sources };
  }

  private startLoop(
    buffer: AudioBuffer,
    output: AudioNode,
  ): AudioBufferSourceNode {
    const source = this.context.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    source.connect(output);
    source.start();
    return source;
  }

  private loop(track: MusicTrackId): LoopBuffers {
    const cached = this.loops.get(track);
    if (cached) return cached;
    const { base, climax } = renderMusic(track);
    const loop = {
      base: toAudioBuffer(this.context, base),
      climax: climax && toAudioBuffer(this.context, climax),
    };
    this.loops.set(track, loop);
    return loop;
  }
}
