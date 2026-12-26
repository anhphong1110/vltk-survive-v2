import type { PartnerEnrageSpec } from "../../data/schema.ts";
import type { SimContext } from "../definitions.ts";
import type { HostileProfile } from "./profile.ts";

export const BOSS_BODY_TELEGRAPH_GAP_SECONDS = 0.4;

function isPartner(ctx: SimContext, slot: number, other: number): boolean {
  const { enemies } = ctx;
  const { kindIndex } = enemies.buffer;
  return (
    other !== slot &&
    kindIndex[other] === kindIndex[slot] &&
    enemies.hp[other]! > 0
  );
}

export function assignBody(
  ctx: SimContext,
  slot: number,
  profile: HostileProfile,
): void {
  const { enemies } = ctx;
  let partners = 0;
  for (let other = 0; other < enemies.count; other += 1) {
    if (isPartner(ctx, slot, other)) partners += 1;
  }
  const body = partners % profile.bodies.length;
  enemies.bodyIndex[slot] = body;
  enemies.buffer.elementIndex[slot] = profile.bodies[body]![0]!.elementIndex;
}

export function lockPartnerBodies(ctx: SimContext, slot: number): void {
  const { enemies } = ctx;
  for (let other = 0; other < enemies.count; other += 1) {
    if (isPartner(ctx, slot, other)) {
      enemies.markLockSeconds[other] = BOSS_BODY_TELEGRAPH_GAP_SECONDS + ctx.dt;
    }
  }
}

export function enragePartners(
  ctx: SimContext,
  slot: number,
  enrage: PartnerEnrageSpec,
): void {
  const { enemies } = ctx;
  for (let other = 0; other < enemies.count; other += 1) {
    if (!isPartner(ctx, slot, other) || enemies.enraged[other] === 1) continue;
    enemies.enraged[other] = 1;
    enemies.speed[other]! *= enrage.moveSpeedMultiplier;
    enemies.damage[other]! *= enrage.damageMultiplier;
  }
}
