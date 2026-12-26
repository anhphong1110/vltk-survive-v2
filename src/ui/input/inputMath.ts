export interface ScreenVector {
  right: number;
  up: number;
}

export interface SurfaceRect {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
}

export function keyboardVector(
  up: boolean,
  down: boolean,
  left: boolean,
  right: boolean,
  out: ScreenVector,
): ScreenVector {
  const x = Number(right) - Number(left);
  const y = Number(up) - Number(down);
  const scale = x !== 0 && y !== 0 ? Math.SQRT1_2 : 1;
  out.right = x * scale;
  out.up = y * scale;
  return out;
}

export function joystickVector(
  originX: number,
  originY: number,
  x: number,
  y: number,
  radius: number,
  deadZone: number,
  out: ScreenVector,
): ScreenVector {
  const dx = (x - originX) / radius;
  const dy = (originY - y) / radius;
  const length = Math.hypot(dx, dy);
  if (length <= deadZone) {
    out.right = 0;
    out.up = 0;
    return out;
  }
  const magnitude = Math.min(1, (length - deadZone) / (1 - deadZone));
  out.right = (dx / length) * magnitude;
  out.up = (dy / length) * magnitude;
  return out;
}

export function clientToNdc(
  clientX: number,
  clientY: number,
  rect: SurfaceRect,
  out: ScreenVector,
): ScreenVector {
  out.right = ((clientX - rect.left) / rect.width) * 2 - 1;
  out.up = 1 - ((clientY - rect.top) / rect.height) * 2;
  return out;
}
