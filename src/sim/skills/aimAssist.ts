import { ENTITY_FLAGS } from "../../contracts/snapshot.ts";
import type { EnemyPool } from "../pools/enemyPool.ts";

export const AIM_ASSIST_CONE_RADIANS = (15 * Math.PI) / 180;
const CONE_COSINE = Math.cos(AIM_ASSIST_CONE_RADIANS);

export type AssistPool = Pick<
  EnemyPool,
  "buffer" | "baseFlags" | "count" | "isAlive"
>;

function assistRank(flags: number): number {
  if (flags & ENTITY_FLAGS.boss) return 2;
  return flags & ENTITY_FLAGS.elite ? 1 : 0;
}

export function assistTarget(
  enemies: AssistPool,
  originX: number,
  originZ: number,
  aimX: number,
  aimZ: number,
  range: number,
): number {
  const { x, z, radius } = enemies.buffer;
  const aimLength = Math.sqrt(aimX * aimX + aimZ * aimZ);
  let best = -1;
  let bestRank = -1;
  let bestDistance = Infinity;
  for (let slot = 0; slot < enemies.count; slot += 1) {
    if (!enemies.isAlive(slot)) continue;
    const dx = x[slot]! - originX;
    const dz = z[slot]! - originZ;
    const distance = Math.sqrt(dx * dx + dz * dz);
    if (distance > range + radius[slot]!) continue;
    const alignment = dx * aimX + dz * aimZ;
    if (alignment < CONE_COSINE * distance * aimLength) continue;
    const rank = assistRank(enemies.baseFlags[slot]!);
    if (rank < bestRank) continue;
    if (rank === bestRank && distance >= bestDistance) continue;
    best = slot;
    bestRank = rank;
    bestDistance = distance;
  }
  return best;
}
