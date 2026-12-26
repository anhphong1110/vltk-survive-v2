import type { SimContext, SkillCast } from "../../definitions.ts";

export function aimedRadians(ctx: SimContext, cast: SkillCast): number {
  if (cast.manualAim) return cast.facingRadians;
  const dx = cast.targetX - ctx.hero.x;
  const dz = cast.targetZ - ctx.hero.z;
  if (dx === 0 && dz === 0) return cast.facingRadians;
  return Math.atan2(dz, dx);
}

export function fanOffset(
  index: number,
  count: number,
  spreadRadians: number,
): number {
  if (count <= 1) return 0;
  return spreadRadians * (index / (count - 1) - 0.5);
}
