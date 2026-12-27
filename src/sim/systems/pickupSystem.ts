import { PICKUP_KINDS } from "../../contracts/simEvents.ts";
import type { SimRuntime } from "../state.ts";
import { gainHeroXp } from "./heroSystem.ts";

const MAGNET_SPEED_SU = 600;
export const COLLECT_DISTANCE_SU = 24;

function collect(rt: SimRuntime, slot: number): void {
  const { pickups } = rt;
  const { buffer } = pickups;
  const kind = PICKUP_KINDS[buffer.pickupKindIndex[slot]!]!;
  const amount = pickups.amount[slot]!;
  if (kind === "xp") gainHeroXp(rt, amount);
  const event = rt.events.emit("pickupCollected");
  event.kind = kind;
  event.rarityIndex = buffer.rarityIndex[slot]!;
  event.amount = amount;
  event.x = buffer.x[slot]!;
  event.z = buffer.z[slot]!;
  pickups.removeAt(slot);
}

export function updatePickups(rt: SimRuntime): void {
  const { pickups, dt } = rt;
  const { x, z } = pickups.buffer;
  const { hero } = rt.snapshot;
  for (let slot = pickups.count - 1; slot >= 0; slot -= 1) {
    const dx = hero.x - x[slot]!;
    const dz = hero.z - z[slot]!;
    let distance = Math.sqrt(dx * dx + dz * dz);
    if (distance <= rt.stats.pickupRadius && distance > 0) {
      const step = Math.min(distance, MAGNET_SPEED_SU * dt);
      x[slot] = x[slot]! + (dx / distance) * step;
      z[slot] = z[slot]! + (dz / distance) * step;
      distance -= step;
    }
    if (distance <= COLLECT_DISTANCE_SU) collect(rt, slot);
  }
}

export function vacuumPickups(rt: SimRuntime): void {
  for (let slot = rt.pickups.count - 1; slot >= 0; slot -= 1) {
    collect(rt, slot);
  }
}
