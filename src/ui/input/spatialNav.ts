import type { NavDirection } from "./gamepad.ts";

export interface Box {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
}

const SIDE_GAP_WEIGHT = 2;
const SIDE_CENTER_WEIGHT = 0.1;

function gap(
  start: number,
  size: number,
  otherStart: number,
  otherSize: number,
): number {
  return Math.max(
    0,
    otherStart - (start + size),
    start - (otherStart + otherSize),
  );
}

function score(from: Box, to: Box, direction: NavDirection): number {
  const dx = to.left + to.width / 2 - (from.left + from.width / 2);
  const dy = to.top + to.height / 2 - (from.top + from.height / 2);
  const horizontal = direction === "left" || direction === "right";
  const sign = direction === "right" || direction === "down" ? 1 : -1;
  const ahead = sign * (horizontal ? dx : dy);
  if (ahead <= 1) return Number.POSITIVE_INFINITY;
  const sideGap = horizontal
    ? gap(from.top, from.height, to.top, to.height)
    : gap(from.left, from.width, to.left, to.width);
  const sideCenter = Math.abs(horizontal ? dy : dx);
  return (
    ahead + SIDE_GAP_WEIGHT * sideGap + SIDE_CENTER_WEIGHT * sideCenter
  );
}

export function nearestInDirection(
  from: Box,
  boxes: readonly Box[],
  direction: NavDirection,
): number {
  let best = -1;
  let bestScore = Number.POSITIVE_INFINITY;
  boxes.forEach((box, index) => {
    const value = score(from, box, direction);
    if (value < bestScore) {
      best = index;
      bestScore = value;
    }
  });
  return best;
}
