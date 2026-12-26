import { SFX_SPECS } from "./sfxSpecs.ts";
import { SFX_IDS, type SfxId, type SfxTier } from "./types.ts";

export const MAX_VOICES = 16;
export const GOLD_STREAK_WINDOW_MS = 600;
export const GOLD_STREAK_STEP = 0.04;
export const GOLD_STREAK_MAX = 10;

const FREE = -1;

const SFX_INDEX = Object.fromEntries(
  SFX_IDS.map((id, index) => [id, index]),
) as Readonly<Record<SfxId, number>>;

export class SfxMixer {
  rate = 1;
  private readonly voiceSfx = new Int8Array(MAX_VOICES).fill(FREE);
  private readonly voiceStartMs = new Float64Array(MAX_VOICES);
  private readonly voiceEndMs = new Float64Array(MAX_VOICES);
  private readonly lastStartMs = new Float64Array(SFX_IDS.length).fill(
    Number.NEGATIVE_INFINITY,
  );
  private goldStreak = 0;

  constructor(private readonly random: () => number = Math.random) {}

  request(id: SfxId, nowMs: number): number {
    const spec = SFX_SPECS[id];
    const index = SFX_INDEX[id];
    const sinceLast = nowMs - this.lastStartMs[index]!;
    if (sinceLast < spec.cooldownMs) return FREE;
    this.expire(nowMs);
    const slot = this.slotFor(index);
    if (slot === FREE) return FREE;
    this.rate = this.rateFor(id, sinceLast);
    this.lastStartMs[index] = nowMs;
    this.voiceSfx[slot] = index;
    this.voiceStartMs[slot] = nowMs;
    this.voiceEndMs[slot] = nowMs + spec.durationMs / this.rate;
    return slot;
  }

  voiceAt(slot: number): SfxId | null {
    return SFX_IDS[this.voiceSfx[slot]!] ?? null;
  }

  private rateFor(id: SfxId, sinceLastMs: number): number {
    if (id === "gold") {
      this.goldStreak =
        sinceLastMs <= GOLD_STREAK_WINDOW_MS
          ? Math.min(this.goldStreak + 1, GOLD_STREAK_MAX)
          : 0;
      return 1 + this.goldStreak * GOLD_STREAK_STEP;
    }
    const { pitchJitter } = SFX_SPECS[id];
    if (pitchJitter === 0) return 1;
    return 1 + (this.random() * 2 - 1) * pitchJitter;
  }

  private expire(nowMs: number): void {
    for (let slot = 0; slot < MAX_VOICES; slot += 1) {
      if (this.voiceEndMs[slot]! <= nowMs) this.voiceSfx[slot] = FREE;
    }
  }

  private slotFor(index: number): number {
    const { tier, maxVoices } = SFX_SPECS[SFX_IDS[index]!];
    let free = FREE;
    let same = 0;
    let oldestSame = FREE;
    for (let slot = 0; slot < MAX_VOICES; slot += 1) {
      const voice = this.voiceSfx[slot]!;
      if (voice === FREE) {
        if (free === FREE) free = slot;
      } else if (voice === index) {
        same += 1;
        oldestSame = this.older(slot, oldestSame);
      }
    }
    if (same >= maxVoices) return tier === 3 ? FREE : oldestSame;
    if (free !== FREE) return free;
    return this.evictFor(tier);
  }

  private evictFor(tier: SfxTier): number {
    if (tier === 3) return FREE;
    const combat = this.oldestOfTier(3);
    if (combat !== FREE || tier === 2) return combat;
    const reward = this.oldestOfTier(2);
    return reward !== FREE ? reward : this.oldestOfTier(1);
  }

  private oldestOfTier(tier: SfxTier): number {
    let oldest = FREE;
    for (let slot = 0; slot < MAX_VOICES; slot += 1) {
      const id = this.voiceAt(slot);
      if (id !== null && SFX_SPECS[id].tier === tier) {
        oldest = this.older(slot, oldest);
      }
    }
    return oldest;
  }

  private older(slot: number, other: number): number {
    if (other === FREE) return slot;
    return this.voiceStartMs[slot]! < this.voiceStartMs[other]! ? slot : other;
  }
}
