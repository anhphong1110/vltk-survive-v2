import type { ElementId } from "../../contracts/elements.ts";
import type { SkillVariantId } from "../../contracts/skills.ts";
import {
  variantLevelValue,
  type SkillDelivery,
} from "../../data/schema/skillDelivery.ts";
import type {
  BuffModifierSpec,
  BuffSkillSpec,
  SkillEffect,
  SkillSpec,
} from "../../data/schema/skills.ts";

export interface DetailLineVm {
  readonly text: string;
  readonly tone?: "cost";
}

const line = (text: string): DetailLineVm => ({ text });

const percent = (value: number): string => `${Math.round(value * 100)}%`;

const tenth = (value: number): number => Math.round(value * 10) / 10;

const degrees = (radians: number): number =>
  Math.round((radians * 180) / Math.PI);

export function skillDamage(
  spec: SkillSpec,
  level: number,
  multiplier = 1,
): number {
  const damage = spec.baseDamage + spec.damagePerLevel * (level - 1);
  return tenth(damage * multiplier);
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

function deliveryText(
  delivery: SkillDelivery,
  element: ElementId,
  level: number,
): string[] {
  switch (delivery.kind) {
    case "chain":
      return [
        `Nảy ${delivery.targets} lượt, tối đa ${delivery.maxHitsPerTarget} đòn/mục tiêu`,
      ];
    case "nova":
      return [`${delivery.pulses} nhịp nổ, bán kính ${delivery.radius}`];
    case "zone":
      return [
        `Vùng ${delivery.radius}, kéo dài ${delivery.durationSeconds}s, gây sát thương mỗi ${delivery.tickSeconds}s`,
      ];
    case "strike": {
      const sameTarget =
        delivery.strikes > 1 && delivery.distinctTargets === 1
          ? " cùng 1 mục tiêu"
          : "";
      return [
        `${delivery.strikes} đòn giáng${sameTarget}, bán kính ${delivery.radius}`,
      ];
    }
    case "orbit":
      return [
        `${delivery.blades} kiếm bay quanh ${delivery.durationSeconds}s, chém mỗi ${delivery.tickSeconds}s`,
      ];
    case "cone":
      return [
        `${delivery.hits} nhát quét, tầm ${delivery.radius}, góc ${degrees(2 * delivery.halfAngleRadians)}°`,
      ];
    case "projectile":
      return [`${delivery.projectiles} đạn, xuyên ${delivery.pierce}`];
    case "boomerang": {
      const thrown = `${delivery.projectiles} phi đao hồi toàn`;
      if (delivery.hoverHits === 0) return [thrown];
      return [
        thrown,
        `Treo ở đỉnh ${delivery.hoverHits} đòn, mỗi ${delivery.hoverTickSeconds}s`,
      ];
    }
    case "dash": {
      const fire = element === "hoa" ? " lửa" : "";
      const clone = `Phân thân${fire} xung ${delivery.distance} su, ${delivery.passes} lượt (hero giữ vị trí)`;
      if (delivery.trailTickDamage === null) return [clone];
      return [
        clone,
        `Vệt${fire} ${delivery.trailSeconds}s: ${variantLevelValue(delivery.trailTickDamage, level)} sát thương mỗi ${delivery.trailTickSeconds}s`,
      ];
    }
  }
}

function effectText(
  effect: SkillEffect,
  level: number,
): string {
  switch (effect.kind) {
    case "stun":
      return `Choáng ${effect.seconds}s`;
    case "slow":
      return `Làm chậm còn ${percent(effect.speedMultiplier)} trong ${effect.seconds}s`;
    case "pull":
      return "Kéo địch về tâm";
    case "execute":
      return `Sát thương ×${effect.damageMultiplier} khi máu địch từ ${percent(effect.hpRatio)} trở xuống`;
    case "groundFire":
      return `Vùng lửa bán kính ${effect.radius}, ${effect.seconds}s: ${variantLevelValue(effect.tickDamage, level)} sát thương mỗi ${effect.tickSeconds}s`;
    case "explosion": {
      const when = effect.trigger === "kill" ? "hạ mục tiêu" : "kết thúc";
      return `Nổ khi ${when}: ${percent(effect.damagePct)} sát thương đòn, bán kính ${effect.radius}`;
    }
    case "healOnKill":
      return `Kết liễu hồi ${percent(effect.maxHpPct)} Max HP (tối đa ${effect.maxKillsPerCast}/lần)`;
  }
}

const BUFF_STATS: readonly [string, keyof BuffModifierSpec][] = [
  ["Sát thương", "damagePct"],
  ["Tốc đánh", "attackSpeedPct"],
  ["Tốc chạy", "moveSpeedPct"],
  ["Giảm sát thương nhận", "damageReductionPct"],
];

function change(from: string | number, to: string | number): string {
  return from === to ? `${to}` : `${from} → ${to}`;
}

function buffStat(
  spec: BuffSkillSpec,
  stat: keyof BuffModifierSpec,
  level: number,
): number {
  return spec.modifiers[stat] + spec.modifiersPerLevel[stat] * (level - 1);
}

function auraText(
  spec: BuffSkillSpec,
  from: number,
  to: number,
): string | null {
  if (spec.auraTickSeconds === null || spec.aoeRadius === null) return null;
  const damage = change(skillDamage(spec, from), skillDamage(spec, to));
  return `Hào quang bán kính ${spec.aoeRadius}: ${damage} sát thương mỗi ${spec.auraTickSeconds}s`;
}

export function buffUpgradeDetails(
  spec: SkillSpec,
  from: number,
  to: number,
): DetailLineVm[] {
  if (spec.kind !== "buff") return [];
  const details = BUFF_STATS.filter(
    ([, stat]) => buffStat(spec, stat, to) > 0,
  ).map(([label, stat]) => {
    const values = change(
      `+${percent(buffStat(spec, stat, from))}`,
      `+${percent(buffStat(spec, stat, to))}`,
    );
    return line(`${label} ${values}`);
  });
  if (spec.shieldMaxHpPct > 0) {
    details.push(line(`Khiên ${percent(spec.shieldMaxHpPct)} máu tối đa`));
  }
  const aura = auraText(spec, from, to);
  if (aura !== null) details.push(line(aura));
  if (spec.hpCostPct > 0) {
    details.push({
      text: `↓ −${percent(spec.hpCostPct)} HP hiện tại khi kích hoạt (không hạ dưới 1 HP)`,
      tone: "cost",
    });
  }
  details.push(line(`Kéo dài ${spec.durationSeconds}s`));
  return details;
}

export function formDetails(
  spec: SkillSpec,
  level: number,
  variantId?: SkillVariantId,
): DetailLineVm[] {
  const form = activeForm(spec, variantId);
  if (form === null) return buffUpgradeDetails(spec, level, level);
  const damage = skillDamage(spec, level, form.damageMultiplier);
  return [
    ...deliveryText(form.delivery, spec.element, level),
    ...form.effects.map((effect) => effectText(effect, level)),
    `Sát thương ${damage}`,
  ].map(line);
}

export function skillDetails(
  spec: SkillSpec,
  level: number,
  variantId?: SkillVariantId,
): DetailLineVm[] {
  return [
    ...formDetails(spec, level, variantId),
    line(`Hồi chiêu ${spec.cooldownSeconds}s`),
  ];
}
