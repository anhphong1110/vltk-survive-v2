import type { SkillVariantId } from "../contracts/skills.ts";
import type { SkillDelivery } from "../data/schema/skillDelivery.ts";
import type {
  BuffSkillSpec,
  SkillEffect,
  SkillSpec,
} from "../data/schema/skills.ts";

const percent = (value: number): string => `${Math.round(value * 100)}%`;

const degrees = (radians: number): number =>
  Math.round((radians * 180) / Math.PI);

export function skillDamage(
  spec: SkillSpec,
  level: number,
  multiplier = 1,
): number {
  const damage = spec.baseDamage + spec.damagePerLevel * (level - 1);
  return Math.round(damage * multiplier * 10) / 10;
}

export function activeForm(spec: SkillSpec, variantId?: SkillVariantId) {
  if (spec.kind !== "active") return null;
  const variant = spec.variants.find((entry) => entry.id === variantId);
  return {
    delivery: variant?.delivery ?? spec.delivery,
    effects: variant?.effects ?? spec.effects,
    damageMultiplier: variant?.damageMultiplier ?? 1,
  };
}

function deliveryText(delivery: SkillDelivery): string {
  switch (delivery.kind) {
    case "chain":
      return `Nảy ${delivery.targets} lượt, tối đa ${delivery.maxHitsPerTarget} đòn/mục tiêu`;
    case "nova":
      return `${delivery.pulses} nhịp nổ, bán kính ${delivery.radius}`;
    case "zone":
      return `Vùng ${delivery.radius}, kéo dài ${delivery.durationSeconds}s, gây sát thương mỗi ${delivery.tickSeconds}s`;
    case "strike":
      return `${delivery.strikes} tia sét, bán kính ${delivery.radius}`;
    case "orbit":
      return `${delivery.blades} kiếm bay quanh ${delivery.durationSeconds}s, chém mỗi ${delivery.tickSeconds}s`;
    case "cone":
      return `${delivery.hits} nhát quét, tầm ${delivery.radius}, góc ${degrees(2 * delivery.halfAngleRadians)}°`;
    case "projectile":
      return `${delivery.projectiles} đạn, xuyên ${delivery.pierce}`;
    case "boomerang":
      return `${delivery.projectiles} phi đao hồi toàn`;
    case "dash":
      return `${delivery.passes} lượt lướt xuyên`;
  }
}

function effectText(effect: SkillEffect): string {
  switch (effect.kind) {
    case "stun":
      return `Choáng ${effect.seconds}s`;
    case "slow":
      return `Làm chậm còn ${percent(effect.speedMultiplier)}`;
    case "pull":
      return "Kéo địch về tâm";
    case "execute":
      return `Sát thương ×${effect.damageMultiplier} khi máu địch từ ${percent(effect.hpRatio)} trở xuống`;
    case "groundFire":
      return "Để lại vùng lửa";
    case "explosion":
      return `Nổ khi kết thúc: ${percent(effect.damagePct)} sát thương đòn, bán kính ${effect.radius}`;
    default:
      return "Hiệu ứng đặc biệt";
  }
}

function auraText(spec: BuffSkillSpec, level: number): string | null {
  if (spec.auraTickSeconds === null || spec.aoeRadius === null) return null;
  return `Hào quang bán kính ${spec.aoeRadius}: ${skillDamage(spec, level)} sát thương mỗi ${spec.auraTickSeconds}s`;
}

export function buffDetails(spec: SkillSpec, level: number): string[] {
  if (spec.kind !== "buff") return [];
  const steps = level - 1;
  const { modifiers, modifiersPerLevel: per } = spec;
  const lines: [string, number][] = [
    ["Sát thương", modifiers.damagePct + per.damagePct * steps],
    ["Tốc đánh", modifiers.attackSpeedPct + per.attackSpeedPct * steps],
    ["Tốc chạy", modifiers.moveSpeedPct + per.moveSpeedPct * steps],
    [
      "Giảm sát thương nhận",
      modifiers.damageReductionPct + per.damageReductionPct * steps,
    ],
  ];
  const details = lines
    .filter(([, value]) => value > 0)
    .map(([label, value]) => `${label} +${percent(value)}`);
  if (spec.shieldMaxHpPct > 0) {
    details.push(`Khiên ${percent(spec.shieldMaxHpPct)} máu tối đa`);
  }
  const aura = auraText(spec, level);
  if (aura !== null) details.push(aura);
  details.push(`Kéo dài ${spec.durationSeconds}s`);
  return details;
}

export function formDetails(
  spec: SkillSpec,
  level: number,
  variantId?: SkillVariantId,
): string[] {
  const form = activeForm(spec, variantId);
  if (form === null) return buffDetails(spec, level);
  return [
    deliveryText(form.delivery),
    ...form.effects.map(effectText),
    `Sát thương ${skillDamage(spec, level, form.damageMultiplier)}`,
  ];
}

export function skillDetails(
  spec: SkillSpec,
  level: number,
  variantId?: SkillVariantId,
): string[] {
  return [
    ...formDetails(spec, level, variantId),
    `Hồi chiêu ${spec.cooldownSeconds}s`,
  ];
}
