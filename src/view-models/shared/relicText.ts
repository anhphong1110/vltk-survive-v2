import type { ContentEffect, RunModifier } from "../../data/schema/effects.ts";
import type { RelicSpec } from "../../data/schema/progression.ts";
import { effectText } from "./effectText.ts";
import { percentText } from "./gearLabels.ts";

const MODIFIER_LABELS: Readonly<Record<RunModifier, string>> = {
  goldIncomePct: "Thu nhập vàng",
  shopPricePct: "Giá cửa hàng",
  rerollCostPct: "Giá làm mới cửa hàng",
  waveHealPct: "Hồi máu sau ải",
  xpPct: "Kinh nghiệm",
  buffCooldownPct: "Hồi chiêu buff",
  dashCooldownPct: "Hồi chiêu lướt",
  damageTakenPct: "Sát thương nhận vào",
};

export interface RelicCardVm {
  readonly name: string;
  readonly benefits: readonly string[];
  readonly drawbacks: readonly string[];
}

export function contentEffectText(effect: ContentEffect): string {
  if (effect.kind !== "runModifier") return effectText(effect);
  const sign = effect.value < 0 ? "−" : "+";
  return `${sign}${percentText(Math.abs(effect.value))} ${MODIFIER_LABELS[effect.modifier]}`;
}

export function relicCard(spec: RelicSpec): RelicCardVm {
  return {
    name: spec.name,
    benefits: spec.benefits.map(contentEffectText),
    drawbacks: spec.drawbacks.map(contentEffectText),
  };
}
