import type { SimContext, SkillCast } from "../../definitions.ts";
import { fireDueBursts, startBursts } from "../bursts.ts";
import { flatTickDamage } from "../burning.ts";
import {
  carrier,
  carrierAnchorRadians,
  spawnCarrier,
  takeDueTick,
} from "../carriers.ts";
import type { DeliveryOf, SkillForm } from "../forms.ts";
import { formHit } from "../hits.ts";
import { line, strikeLine } from "../lineStrike.ts";
import type { DeliveryExecutor } from "./executor.ts";
import { aimedRadians } from "./fan.ts";

type DashForm = SkillForm<DeliveryOf<"dash">>;

export const CLONE_DASH_SECONDS = 0.2;

function aimLine(ctx: SimContext, cast: SkillCast, form: DashForm): void {
  line.x = ctx.hero.x;
  line.z = ctx.hero.z;
  line.facingRadians = aimedRadians(ctx, cast);
  line.length = form.delivery.distance * cast.rangeScale;
  line.halfWidth = form.delivery.halfWidth * cast.radiusScale;
}

function prepareCarrier(form: DashForm): void {
  carrier.x = line.x;
  carrier.z = line.z;
  carrier.formCode = form.code;
  carrier.member = 0;
  carrier.blades = 0;
  carrier.anchorRadians = line.facingRadians;
}

function sendClone(ctx: SimContext, form: DashForm, damage: number): void {
  prepareCarrier(form);
  carrier.radius = line.halfWidth;
  carrier.durationSeconds = CLONE_DASH_SECONDS;
  carrier.rangeScale = 1;
  carrier.radiusScale = 1;
  const slot = spawnCarrier(ctx, formHit(form, damage, null));
  if (slot < 0) return;
  const speed = line.length / CLONE_DASH_SECONDS;
  ctx.projectiles.velocityX[slot] = Math.cos(line.facingRadians) * speed;
  ctx.projectiles.velocityZ[slot] = Math.sin(line.facingRadians) * speed;
}

function markTrail(ctx: SimContext, form: DashForm, seconds: number): void {
  const count = Math.ceil(line.length / (2 * line.halfWidth));
  const cos = Math.cos(line.facingRadians);
  const sin = Math.sin(line.facingRadians);
  const request = ctx.fieldRequest;
  for (let index = 0; index < count; index += 1) {
    const along = (line.length * (index + 0.5)) / count;
    request.x = line.x + cos * along;
    request.z = line.z + sin * along;
    request.radius = line.halfWidth;
    request.durationSeconds = seconds;
    request.tickSeconds = form.delivery.trailTickSeconds;
    request.damage = 0;
    request.followHero = false;
    ctx.spawnField(formHit(form, 0, line.halfWidth));
  }
}

function storeTrailSize(length: number, halfWidth: number): void {
  carrier.rangeScale = length;
  carrier.radiusScale = halfWidth;
}

function loadTrailLine(ctx: SimContext, slot: number): void {
  const { projectiles } = ctx;
  line.x = projectiles.buffer.x[slot]!;
  line.z = projectiles.buffer.z[slot]!;
  line.facingRadians = carrierAnchorRadians(ctx, slot);
  line.length = projectiles.rangeScale[slot]!;
  line.halfWidth = projectiles.radiusScale[slot]!;
}

function layTrail(ctx: SimContext, cast: SkillCast, form: DashForm): void {
  const { trailSeconds, trailTickDamage } = form.delivery;
  if (trailTickDamage === null || trailSeconds <= 0) return;
  const seconds = trailSeconds * (1 + cast.params.durationPct);
  prepareCarrier(form);
  carrier.radius = 0;
  carrier.durationSeconds = seconds;
  storeTrailSize(line.length, line.halfWidth);
  const damage = flatTickDamage(form, cast, trailTickDamage);
  spawnCarrier(ctx, formHit(form, damage, null));
  markTrail(ctx, form, seconds);
}

function surge(
  ctx: SimContext,
  cast: SkillCast,
  form: DashForm,
  pass: number,
): void {
  aimLine(ctx, cast, form);
  const damage = cast.damage * form.damageMultiplier;
  const middle = line.length / 2;
  ctx.noteImpact(
    line.x + Math.cos(line.facingRadians) * middle,
    line.z + Math.sin(line.facingRadians) * middle,
    formHit(form, damage, line.halfWidth),
  );
  sendClone(ctx, form, damage);
  strikeLine(ctx, formHit(form, damage, null));
  if (pass === 0) layTrail(ctx, cast, form);
}

function surgeDue(ctx: SimContext, cast: SkillCast, form: DashForm): void {
  const { passes, passIntervalSeconds } = form.delivery;
  fireDueBursts(ctx, cast, form, passes, passIntervalSeconds, surge);
}

function burnTrail(ctx: SimContext, slot: number, form: DashForm): void {
  const { projectiles } = ctx;
  if (projectiles.buffer.radius[slot]! > 0) return;
  const { trailTickSeconds } = form.delivery;
  if (takeDueTick(ctx, slot, trailTickSeconds) < 0) return;
  loadTrailLine(ctx, slot);
  strikeLine(ctx, formHit(form, projectiles.damage[slot]!, null));
}

export const dashDelivery: DeliveryExecutor<"dash"> = {
  activate(ctx, cast, form) {
    startBursts(cast);
    surgeDue(ctx, cast, form);
  },
  activeTick: surgeDue,
  carrierTick: burnTrail,
};
