import type { RelicId } from "../contracts/index.ts";
import { RELIC_SPECS } from "../data/gear/relics.ts";
import type { RunModifier } from "../data/schema.ts";

export function relicPrice(
  basePrice: number,
  relicId: RelicId | null,
  modifier: Extract<RunModifier, "shopPricePct" | "rerollCostPct">,
): number {
  const relic = RELIC_SPECS.find((spec) => spec.id === relicId);
  let change = 0;
  for (const effect of [
    ...(relic?.benefits ?? []),
    ...(relic?.drawbacks ?? []),
  ]) {
    if (effect.kind === "runModifier" && effect.modifier === modifier) {
      change += effect.value;
    }
  }
  return Math.round(basePrice * (1 + change));
}
