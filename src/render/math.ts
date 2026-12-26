export function yawFromFacing(facingRadians: number): number {
  return -facingRadians;
}

export function clampUnit(value: number): number {
  return value > 0 ? Math.min(value, 1) : 0;
}

export function interpolate(
  previous: number,
  current: number,
  alpha: number,
): number {
  return previous + (current - previous) * alpha;
}
