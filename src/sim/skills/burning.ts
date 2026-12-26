import {
  variantLevelValue,
  type SkillEffect,
  type VariantLevelValues,
} from "../../data/schema.ts";
import { clampX, clampZ } from "../combat/spawns.ts";
import type { SimContext, SkillCast } from "../definitions.ts";
import { effectLifeSeconds } from "./carriers.ts";
import type { SkillForm } from "./forms.ts";
import { formHit } from "./hits.ts";

export type GroundFire = Extract<SkillEffect, { kind: "groundFire" }>;

export interface FirePatch {
  x: number;
  z: number;
  radius: number;
  seconds: number;
  tickSeconds: number;
  damage: number;
}

export const firePatch: FirePatch = {
  x: 0,
  z: 0,
  radius: 0,
  seconds: 0,
  tickSeconds: 0,
  damage: 0,
};

export function flatTickDamage(
  form: SkillForm,
  cast: SkillCast,
  values: VariantLevelValues,
): number {
  const levelDamage =
    form.baseDamage + form.damagePerLevel * (cast.level - 1);
  const echoShare = cast.damage / levelDamage;
  return variantLevelValue(values, cast.level) * echoShare;
}

export function igniteGround(ctx: SimContext, form: SkillForm): void {
  const request = ctx.fieldRequest;
  request.x = clampX(firePatch.x);
  request.z = clampZ(firePatch.z);
  request.radius = firePatch.radius;
  request.durationSeconds =
    effectLifeSeconds(ctx, firePatch.seconds) - ctx.dt;
  request.tickSeconds = firePatch.tickSeconds;
  request.damage = firePatch.damage;
  request.followHero = false;
  ctx.spawnField(formHit(form, firePatch.damage, firePatch.radius));
}
