import { MAX_ACTIVE_ENEMIES } from "../../contracts/constants.ts";
import type { HitSource, SimContext } from "../definitions.ts";
import { areaTargets } from "./hits.ts";

const ordered = new Uint16Array(MAX_ACTIVE_ENEMIES);
const distances = new Float64Array(MAX_ACTIVE_ENEMIES);

export interface Line {
  x: number;
  z: number;
  facingRadians: number;
  length: number;
  halfWidth: number;
}

export const line: Line = {
  x: 0,
  z: 0,
  facingRadians: 0,
  length: 0,
  halfWidth: 0,
};

function insertByDistance(slot: number, along: number, size: number): void {
  let index = size;
  while (index > 0 && distances[index - 1]! > along) {
    distances[index] = distances[index - 1]!;
    ordered[index] = ordered[index - 1]!;
    index -= 1;
  }
  distances[index] = along;
  ordered[index] = slot;
}

function collectInLine(ctx: SimContext): number {
  const { x, z, facingRadians, length, halfWidth } = line;
  const cos = Math.cos(facingRadians);
  const sin = Math.sin(facingRadians);
  const half = length / 2;
  const found = ctx.queryCircle(
    x + cos * half,
    z + sin * half,
    Math.hypot(half, halfWidth),
    areaTargets,
  );
  const { buffer } = ctx.enemies;
  let size = 0;
  for (let index = 0; index < found; index += 1) {
    const slot = areaTargets[index]!;
    const dx = buffer.x[slot]! - x;
    const dz = buffer.z[slot]! - z;
    const radius = buffer.radius[slot]!;
    const along = dx * cos + dz * sin;
    const across = Math.abs(dz * cos - dx * sin);
    if (along < -radius || along > length + radius) continue;
    if (across > halfWidth + radius) continue;
    insertByDistance(slot, along, size);
    size += 1;
  }
  return size;
}

export function strikeLine(ctx: SimContext, source: HitSource): void {
  const count = collectInLine(ctx);
  if (count > 0) ctx.strikeSequence(ordered, count, source);
}
