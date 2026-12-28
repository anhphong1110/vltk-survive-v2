import { CAMERA_PITCH_RADIANS, CAMERA_YAW_RADIANS } from "./isometricCamera.ts";

export function screenAngleOfGround(groundAngleRadians: number): number {
  const x = Math.cos(groundAngleRadians);
  const z = Math.sin(groundAngleRadians);
  const sin = Math.sin(CAMERA_YAW_RADIANS);
  const cos = Math.cos(CAMERA_YAW_RADIANS);
  const right = x * cos - z * sin;
  const up = (-x * sin - z * cos) * Math.sin(CAMERA_PITCH_RADIANS);
  return Math.atan2(up, right);
}
