export const SPRITE_ANIMATIONS = [
  "idle",
  "run",
  "attack",
  "hit",
  "die",
] as const;

export const ANIMATION = {
  idle: 0,
  run: 1,
  attack: 2,
  hit: 3,
  die: 4,
} as const;

export const ANIMATION_FRAMES = Uint8Array.of(4, 6, 6, 2, 5);
export const ANIMATION_FPS = Uint8Array.of(6, 10, 12, 12, 10);
export const MAX_ANIMATION_FRAMES = 6;

export function loopFrame(animation: number, seconds: number): number {
  return (
    Math.floor(seconds * ANIMATION_FPS[animation]!) %
    ANIMATION_FRAMES[animation]!
  );
}

export function onceFrame(animation: number, seconds: number): number {
  return Math.min(
    Math.floor(seconds * ANIMATION_FPS[animation]!),
    ANIMATION_FRAMES[animation]! - 1,
  );
}
