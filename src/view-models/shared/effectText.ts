import type {
  ContentEffect,
  EffectTrigger,
  TriggeredAction,
} from "../../data/schema.ts";
import { percentText, statText } from "./gearLabels.ts";
import { TAG_NAMES } from "./labels.ts";

const TRIGGER_NAMES: Readonly<Record<EffectTrigger, string>> = {
  hit: "Trúng địch",
  crit: "Chí mạng",
  kill: "Hạ địch",
  dash: "Lướt",
  buffCast: "Kích buff",
  shieldBreak: "Vỡ khiên",
  waveStart: "Đầu ải",
};

const RESONANCE_TEXT: Readonly<Record<string, string>> = {
  mainTagDamagePct: "sát thương tag chính",
  maxHpPct: "máu tối đa",
  shieldPct: "khiên",
  critChance: "tỷ lệ chí mạng",
  critDamagePct: "sát thương chí mạng",
  dashCooldownPct: "hồi lướt",
  attackSpeedPct: "tốc đánh",
  buffCooldownPct: "hồi buff",
  radiusPct: "bán kính",
};

function actionText(action: TriggeredAction): string {
  switch (action.kind) {
    case "strike":
      return `giáng đòn ${percentText(action.damagePct)} sát thương`;
    case "heal":
      return `hồi ${percentText(action.maxHpPct)} máu`;
    case "shield":
      return `khiên ${percentText(action.maxHpPct)} máu`;
    case "stun":
      return `choáng ${action.seconds}s`;
    case "empower":
      return `${statText(action.bonus)} trong ${action.seconds}s`;
  }
}

export function effectText(effect: ContentEffect): string {
  switch (effect.kind) {
    case "stat":
      return statText(effect);
    case "tagDamage":
      return `+${percentText(effect.damagePct)} sát thương ${TAG_NAMES[effect.tag]}`;
    case "triggered": {
      const tags = effect.tags.map((tag) => TAG_NAMES[tag]).join("/");
      const when = `${TRIGGER_NAMES[effect.trigger]}${tags ? ` (${tags})` : ""}`;
      const cooldown =
        effect.cooldownSeconds > 0 ? `, hồi ${effect.cooldownSeconds}s` : "";
      return `${when}: ${actionText(effect.action)}${cooldown}`;
    }
    default:
      return "";
  }
}

export function resonanceText(bonus: object): string {
  return Object.entries(bonus as Record<string, number>)
    .map(
      ([key, value]) =>
        `${value < 0 ? "−" : "+"}${percentText(Math.abs(value))} ${RESONANCE_TEXT[key] ?? key}`,
    )
    .join(", ");
}
