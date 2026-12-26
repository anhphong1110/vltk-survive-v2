import { MAX_ACTIVE_ENEMIES } from "../../contracts/constants.ts";

export interface DistanceOrder {
  readonly slots: Uint16Array;
  readonly distances: Float64Array;
}

export function createDistanceOrder(): DistanceOrder {
  return {
    slots: new Uint16Array(MAX_ACTIVE_ENEMIES),
    distances: new Float64Array(MAX_ACTIVE_ENEMIES),
  };
}

export function insertByDistanceThenUid(
  order: DistanceOrder,
  size: number,
  uids: Uint32Array,
  slot: number,
  distance: number,
): void {
  const { slots, distances } = order;
  let index = size;
  while (index > 0) {
    const previous = distances[index - 1]!;
    if (previous < distance) break;
    if (previous === distance && uids[slots[index - 1]!]! < uids[slot]!) break;
    distances[index] = previous;
    slots[index] = slots[index - 1]!;
    index -= 1;
  }
  distances[index] = distance;
  slots[index] = slot;
}
