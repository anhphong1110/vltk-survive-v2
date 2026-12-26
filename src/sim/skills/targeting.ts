import { MAX_ACTIVE_ENEMIES } from "../../contracts/constants.ts";
import type { SimContext } from "../definitions.ts";

const hitCounts = new Uint8Array(MAX_ACTIVE_ENEMIES);

export function hitsOn(ctx: SimContext, slot: number): number {
  return ctx.visited(slot) ? hitCounts[slot]! : 0;
}

export function markHit(ctx: SimContext, slot: number): void {
  hitCounts[slot] = hitsOn(ctx, slot) + 1;
  ctx.visit(slot);
}

export interface TargetSearch {
  orderX: number;
  orderZ: number;
  gateX: number;
  gateZ: number;
  range: number;
  maxHits: number;
  excluded: number;
}

export const targetSearch: TargetSearch = {
  orderX: 0,
  orderZ: 0,
  gateX: 0,
  gateZ: 0,
  range: 0,
  maxHits: 1,
  excluded: -1,
};

function isCandidate(ctx: SimContext, slot: number): boolean {
  const { gateX, gateZ, range, maxHits, excluded } = targetSearch;
  if (slot === excluded || !ctx.enemies.isAlive(slot)) return false;
  if (hitsOn(ctx, slot) >= maxHits) return false;
  const { x, z, radius } = ctx.enemies.buffer;
  const reach = range + radius[slot]!;
  return (x[slot]! - gateX) ** 2 + (z[slot]! - gateZ) ** 2 <= reach * reach;
}

export function pickTarget(ctx: SimContext): number {
  const { orderX, orderZ } = targetSearch;
  const { x, z, uid } = ctx.enemies.buffer;
  let best = -1;
  let bestHits = Infinity;
  let bestDistance = Infinity;
  for (let slot = 0; slot < ctx.enemies.count; slot += 1) {
    if (!isCandidate(ctx, slot)) continue;
    const hits = hitsOn(ctx, slot);
    const distance = (x[slot]! - orderX) ** 2 + (z[slot]! - orderZ) ** 2;
    const better =
      hits < bestHits ||
      (hits === bestHits &&
        (distance < bestDistance ||
          (distance === bestDistance && uid[slot]! < uid[best]!)));
    if (!better) continue;
    best = slot;
    bestHits = hits;
    bestDistance = distance;
  }
  return best;
}
