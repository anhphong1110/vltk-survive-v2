const TWO_PI = Math.PI * 2;

export function angleDifference(a: number, b: number): number {
  const difference = Math.abs(a - b) % TWO_PI;
  return difference > Math.PI ? TWO_PI - difference : difference;
}

export function isInsideCone(
  dx: number,
  dz: number,
  facingRadians: number,
  halfAngleRadians: number,
): boolean {
  if (dx === 0 && dz === 0) return true;
  return (
    angleDifference(Math.atan2(dz, dx), facingRadians) <= halfAngleRadians
  );
}

export function isInsideLine(
  dx: number,
  dz: number,
  facingRadians: number,
  length: number,
  halfWidth: number,
): boolean {
  const cos = Math.cos(facingRadians);
  const sin = Math.sin(facingRadians);
  const along = dx * cos + dz * sin;
  const across = Math.abs(dz * cos - dx * sin);
  return along >= 0 && along <= length && across <= halfWidth;
}
