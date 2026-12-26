import type { MusicTrackId } from "./types.ts";

export type Lead = "pluck" | "flute";

export interface Score {
  readonly bpm: number;
  readonly rootHz: number;
  readonly scale: readonly number[];
  readonly lead: Lead;
  readonly melody: string;
  readonly bass: string;
  readonly drums: string;
}

const MAJOR_PENTATONIC = [0, 2, 4, 7, 9] as const;
const MINOR_PENTATONIC = [0, 3, 5, 7, 10] as const;

// Each character is one eighth note: a scale degree, "." rest, "x" drum.
export const SCORES: Readonly<Record<MusicTrackId, Score>> = {
  zone1: {
    bpm: 72,
    rootHz: 293.66,
    scale: MAJOR_PENTATONIC,
    lead: "pluck",
    melody: "0...2.3.4...3...2.3.2.1.0.......",
    bass: "0.......3.......2.......0.......",
    drums: "x...............x...............",
  },
  zone2: {
    bpm: 88,
    rootHz: 329.63,
    scale: MAJOR_PENTATONIC,
    lead: "pluck",
    melody: "4.5.7.5.4...2...3.4.5.4.2.3.1...",
    bass: "0...3...0...3...1...4...0...0...",
    drums: "x.......x...x...x.......x..x....",
  },
  zone3: {
    bpm: 66,
    rootHz: 220,
    scale: MAJOR_PENTATONIC,
    lead: "flute",
    melody: "5.......7...8...7.....5.4.......",
    bass: "0...2...3...2...0...2...1...0...",
    drums: "................x...............",
  },
  zone4: {
    bpm: 94,
    rootHz: 261.63,
    scale: MINOR_PENTATONIC,
    lead: "flute",
    melody: "0...2.3.5...4.3.2...3.2.1...0...",
    bass: "0.0.....0.0.....3.3.....2.2.....",
    drums: "x..x....x.......x..x....x...x.x.",
  },
  boss: {
    bpm: 124,
    rootHz: 196,
    scale: MINOR_PENTATONIC,
    lead: "pluck",
    melody: "5.55.4..7.77.5..8.88.7..5.4.2.4.",
    bass: "00.000.000.000.033.033.022.02222",
    drums: "x..xx.x.x..xx.x.x..xx.x.x..xxxxx",
  },
};

export const CLIMAX_SCORE: Score = {
  bpm: SCORES.boss.bpm,
  rootHz: SCORES.boss.rootHz * 2,
  scale: MINOR_PENTATONIC,
  lead: "flute",
  melody: "7...8...9.......A...9...8...7...",
  bass: "0.0.0.0.0.0.0.0.3.3.3.3.2.2.2.2.",
  drums: "xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
};
