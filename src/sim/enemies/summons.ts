import type { HostileDelivery } from "../../data/schema.ts";
import type { SimContext } from "../definitions.ts";

export const MAX_LIVING_SUMMONS = 6;
const SUMMON_GAP_SU = 24;

type SummonDelivery = Extract<HostileDelivery, { kind: "summon" }>;

export function livingSummons(ctx: SimContext, slot: number): number {
  const { enemies } = ctx;
  const uid = enemies.buffer.uid[slot]!;
  let living = 0;
  for (let other = 0; other < enemies.count; other += 1) {
    if (enemies.summonerUid[other] === uid && enemies.hp[other]! > 0) {
      living += 1;
    }
  }
  return living;
}

export function summonMinions(
  ctx: SimContext,
  slot: number,
  delivery: SummonDelivery,
  x: number,
  z: number,
): void {
  const { enemies } = ctx;
  const room = MAX_LIVING_SUMMONS - livingSummons(ctx, slot);
  const count = Math.min(delivery.count, room);
  if (count <= 0) return;
  const hp = enemies.maxHp[slot]! * delivery.hpRatio;
  const reach = enemies.buffer.radius[slot]! + SUMMON_GAP_SU;
  const offset = ctx.rng.nextFloat() * Math.PI * 2;
  for (let index = 0; index < count; index += 1) {
    const angle = offset + (index * Math.PI * 2) / count;
    ctx.spawnSummon(
      delivery.enemyId,
      x + Math.cos(angle) * reach,
      z + Math.sin(angle) * reach,
      hp,
      slot,
    );
  }
}
