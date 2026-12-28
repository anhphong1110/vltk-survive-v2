import {
  buffModifiersAtLevel,
  type BuffSkillSpec,
} from "../../data/schema.ts";
import { MAX_SKILL_LEVEL, type SkillLevel } from "../../contracts/skills.ts";
import type {
  BuffSkillDefinition,
  SimContext,
  SkillCast,
} from "../definitions.ts";
import {
  absorbWardHit,
  applyWard,
  startWard,
  tickWard,
} from "./wards.ts";

const AURA_STEPS = 0;
const AURA_PULSES = 1;
const BUFF_SHIELD = 2;
const SEEN_SHIELD = 3;
const CLOCK_EPSILON = 1e-6;

function ownShield(ctx: SimContext): number {
  return ctx.hero.shield - ctx.bloodShield;
}

function grantShield(ctx: SimContext, cast: SkillCast, amount: number): void {
  const before = ownShield(ctx);
  ctx.addShield(amount);
  cast.memory[BUFF_SHIELD] = ownShield(ctx) - before;
  cast.memory[SEEN_SHIELD] = ownShield(ctx);
}

function drainBuffShield(ctx: SimContext, cast: SkillCast): void {
  const shield = ownShield(ctx);
  const dropped = Math.max(0, cast.memory[SEEN_SHIELD]! - shield);
  const unspent = Math.max(0, cast.memory[BUFF_SHIELD]! - dropped);
  cast.memory[BUFF_SHIELD] = Math.min(unspent, shield);
  cast.memory[SEEN_SHIELD] = shield;
}

function pulseAura(
  ctx: SimContext,
  cast: SkillCast,
  spec: BuffSkillSpec,
): void {
  const { auraTickSeconds, aoeRadius, durationSeconds } = spec;
  if (auraTickSeconds === null || aoeRadius === null) return;
  const dueAt = cast.memory[AURA_PULSES]! * auraTickSeconds;
  const elapsed = cast.memory[AURA_STEPS]! * ctx.dt;
  if (dueAt >= durationSeconds - CLOCK_EPSILON) return;
  if (elapsed + ctx.dt / 2 < dueAt) return;
  cast.memory[AURA_PULSES] = cast.memory[AURA_PULSES]! + 1;
  ctx.strikeCircle(ctx.hero.x, ctx.hero.z, aoeRadius * cast.radiusScale, cast);
}

export function createBuffSkill(spec: BuffSkillSpec): BuffSkillDefinition {
  const modifiersByLevel = Array.from({ length: MAX_SKILL_LEVEL }, (_, index) =>
    buffModifiersAtLevel(spec, (index + 1) as SkillLevel),
  );
  return {
    kind: "buff",
    id: spec.id,
    element: spec.element,
    tags: spec.tags,
    cooldownSeconds: spec.cooldownSeconds,
    durationSeconds: spec.durationSeconds,
    aoeRadius: spec.aoeRadius,
    baseDamage: spec.baseDamage,
    damagePerLevel: spec.damagePerLevel,
    role: spec.role,
    apply(modifiers, cast) {
      if (spec.ward) applyWard(modifiers, spec.ward, cast.level);
      const bonus = modifiersByLevel[cast.level - 1]!;
      modifiers.damageMultiplier *= 1 + bonus.damagePct;
      modifiers.attackSpeedMultiplier *= 1 + bonus.attackSpeedPct;
      modifiers.moveSpeedMultiplier *= 1 + bonus.moveSpeedPct;
      modifiers.damageTakenMultiplier *= 1 - bonus.damageReductionPct;
    },
    onStart(ctx, cast) {
      startWard(cast);
      cast.memory[AURA_STEPS] = 0;
      cast.memory[AURA_PULSES] = 0;
      if (spec.hpCostPct > 0) ctx.payHealthShare(spec.hpCostPct);
      const shield = Math.round(ctx.stats.maxHp * spec.shieldMaxHpPct);
      grantShield(ctx, cast, shield);
      pulseAura(ctx, cast, spec);
    },
    onTick(ctx, cast) {
      drainBuffShield(ctx, cast);
      cast.memory[AURA_STEPS] = cast.memory[AURA_STEPS]! + 1;
      pulseAura(ctx, cast, spec);
      if (spec.ward) tickWard(ctx, cast, spec.ward);
    },
    onHeroDamaged(cast, amount) {
      if (spec.ward) absorbWardHit(spec.ward, cast, amount);
    },
    onEnd(ctx, cast) {
      drainBuffShield(ctx, cast);
      ctx.addShield(-cast.memory[BUFF_SHIELD]!);
    },
  };
}
