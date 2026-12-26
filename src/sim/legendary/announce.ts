import type { LegendaryEffectId } from "../../contracts/gear.ts";
import type { SimRuntime } from "../state.ts";

export function announceLegendary(
  rt: SimRuntime,
  effectId: LegendaryEffectId,
  x: number,
  z: number,
): void {
  const event = rt.events.emit("legendaryTriggered");
  event.effectId = effectId;
  event.x = x;
  event.z = z;
}
