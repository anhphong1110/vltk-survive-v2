export function dbToGain(db: number): number {
  return 10 ** (db / 20);
}

export const MUSIC_DUCK_GAIN = dbToGain(-6);
export const COMBAT_DUCK_GAIN = dbToGain(-4);
export const INTERMISSION_GAIN = dbToGain(-3);
export const DUCK_ATTACK_SECONDS = 0.03;
export const DUCK_HOLD_SECONDS = 0.8;
export const DUCK_RELEASE_SECONDS = 0.4;

export interface GainAutomation {
  readonly value: number;
  cancelScheduledValues(time: number): unknown;
  setValueAtTime(value: number, time: number): unknown;
  linearRampToValueAtTime(value: number, time: number): unknown;
}

export function rampGain(
  gain: GainAutomation,
  target: number,
  now: number,
  seconds: number,
): void {
  gain.cancelScheduledValues(now);
  gain.setValueAtTime(gain.value, now);
  gain.linearRampToValueAtTime(target, now + seconds);
}

export function scheduleDuck(
  gain: GainAutomation,
  floor: number,
  now: number,
): void {
  rampGain(gain, floor, now, DUCK_ATTACK_SECONDS);
  const releaseAt = now + DUCK_HOLD_SECONDS;
  gain.setValueAtTime(floor, releaseAt);
  gain.linearRampToValueAtTime(1, releaseAt + DUCK_RELEASE_SECONDS);
}
