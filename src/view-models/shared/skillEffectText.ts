import { variantLevelValue } from "../../data/schema/skillDelivery.ts";
import type {
  BuffWardSpec,
  SkillEffect,
} from "../../data/schema/skills.ts";
import { ELEMENT_NAMES } from "./gearLabels.ts";

const percent = (value: number): string => `${Math.round(value * 100)}%`;

const oneDecimalPercent = (value: number): string =>
  `${Math.round(value * 1000) / 10}%`;

export function effectText(effect: SkillEffect, level: number): string {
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
    case "armorPen":
      return `Phá giáp +${percent(effect.ratio)}`;
    case "vsArmor":
      return `Sát thương ×${effect.damageMultiplier} lên địch có giáp từ ${effect.minArmor}`;
    case "numb":
      return `Tê Liệt địch hệ ${ELEMENT_NAMES[effect.element]}: tốc đánh −${percent(1 - effect.attackSpeedMultiplier)} trong ${effect.seconds}s`;
    case "shred":
      return `Mỗi đòn giảm ${percent(effect.perHit)} giáp địch (tối đa ${percent(effect.max)})`;
    case "burn":
      return `Thiêu đốt ${percent(effect.damagePct / effect.seconds)} sát thương đòn mỗi giây trong ${effect.seconds}s, cộng dồn ${effect.maxStacks} tầng lên hệ ${ELEMENT_NAMES[effect.stackElement]}`;
    case "chainOnDeath":
      return `Địch chết trong vùng phóng 1 tia sét nảy ${effect.range} su`;
    case "linger":
      return `Gặp địch hệ ${ELEMENT_NAMES[effect.element]} kéo dài thêm ${effect.seconds}s`;
    case "eliteBonus":
      return `+${percent(effect.damagePct)} sát thương lên Tinh Anh và Thủ Lĩnh`;
    case "nova":
      return `Lôi quang lan tỏa bán kính ${effect.radius}`;
    case "healOnHit":
      return `Mỗi đòn trúng hồi ${oneDecimalPercent(effect.maxHpPct)} Max HP (tối đa ${percent(effect.capPct)}/lần)`;
    case "resonanceStrike":
      return `Cộng hưởng Tam Tài/Viên Mãn: +${effect.strikes} đòn giáng`;
    case "critBonus":
      return `+${percent(effect.bonus)} sát thương chí mạng`;
    case "seal":
      return sealText(effect);
    case "contactBlast":
      return `Chạm địch nổ bán kính ${effect.radius}`;
    case "fireTrail":
      return `Để lại vệt lửa ${effect.seconds}s`;
    case "sparks":
      return "Khi tàn, mỗi đóa sen bắn ra tia lửa";
    case "eliteShield":
      return `Trúng Tinh Anh/Thủ Lĩnh nhận khiên ${oneDecimalPercent(effect.maxHpPct)} Max HP (tối đa ${percent(effect.capPct)})`;
  }
}

function sealText(effect: Extract<SkillEffect, { kind: "seal" }>): string {
  const echo =
    effect.counterPct === effect.accumulatePct
      ? percent(effect.accumulatePct)
      : `${percent(effect.accumulatePct)} (${percent(effect.counterPct)} với hệ ${ELEMENT_NAMES[effect.counterElement]})`;
  const base = `Đóng ấn ${effect.delaySeconds}s rồi nổ, cộng thêm ${echo} sát thương tích lũy`;
  if (effect.spreadTargets === 0) return base;
  return `${base}; địch chết lan ấn sang ${effect.spreadTargets} địch (${percent(effect.spreadPct)})`;
}

export function wardTexts(
  ward: BuffWardSpec,
  from: number,
  to: number,
): string[] {
  const at = (base: number, perLevel: number, level: number): number =>
    base + perLevel * (level - 1);
  const range = (first: string, last: string): string =>
    first === last ? last : `${first} → ${last}`;
  const texts: string[] = [];
  if (ward.armor > 0) {
    const armor = (level: number): string =>
      `+${Math.round(at(ward.armor, ward.armorPerLevel, level))}`;
    texts.push(`Giáp ${range(armor(from), armor(to))}`);
  }
  const { lifeSteal, reflect, knockback, resist } = ward;
  if (lifeSteal !== null) {
    const steal = (level: number): string =>
      percent(at(lifeSteal.pct, lifeSteal.pctPerLevel, level));
    texts.push(
      `Hút ${range(steal(from), steal(to))} máu từ đòn hệ ${ELEMENT_NAMES[lifeSteal.element]}`,
      "Miễn nhiễm làm chậm",
    );
  }
  if (reflect !== null) {
    texts.push(
      `Phản ${percent(reflect.damagePct)} sát thương nhận thành lôi nổ bán kính ${reflect.radius}`,
    );
  }
  if (knockback !== null) {
    texts.push(
      `Máu dưới ${percent(knockback.hpRatio)}: đẩy lùi địch trong bán kính ${knockback.radius}`,
    );
  }
  texts.push(
    `Giảm ${percent(resist.reduction)} sát thương từ hệ ${ELEMENT_NAMES[resist.element]}`,
  );
  return texts;
}
