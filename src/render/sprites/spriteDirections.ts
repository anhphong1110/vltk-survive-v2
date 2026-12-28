import { CAMERA_YAW_RADIANS } from "../camera/isometricCamera.ts";

export const SPRITE_DIRECTIONS = ["N", "NE", "E", "SE", "S"] as const;

const SECTOR_RADIANS = Math.PI / 4;

export const SECTOR_DIRECTION = Uint8Array.of(4, 3, 2, 1, 0, 1, 2, 3);
export const SECTOR_FLIP = Uint8Array.of(0, 1, 1, 1, 0, 0, 0, 0);

export function facingSector(facingRadians: number): number {
  return (
    Math.round((facingRadians - CAMERA_YAW_RADIANS) / SECTOR_RADIANS) & 7
  );
}
