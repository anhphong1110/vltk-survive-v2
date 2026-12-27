import { MAX_ACTIVE_PICKUPS } from "../../contracts/constants.ts";
import type { PickupBuffer } from "../../contracts/snapshot.ts";
import { moveRow, type Column } from "./columns.ts";

export class PickupPool {
  readonly amount = new Float32Array(MAX_ACTIVE_PICKUPS);
  private readonly columns: readonly Column[];
  private nextUid = 1;

  constructor(readonly buffer: PickupBuffer) {
    this.columns = [
      buffer.uid,
      buffer.pickupKindIndex,
      buffer.rarityIndex,
      buffer.x,
      buffer.z,
      this.amount,
    ];
  }

  get count(): number {
    return this.buffer.count;
  }

  drop(
    kindIndex: number,
    x: number,
    z: number,
    amount: number,
    rarityIndex = 0,
  ): void {
    if (this.buffer.count >= this.buffer.capacity) {
      this.mergeInto(kindIndex, rarityIndex, amount);
      return;
    }
    const slot = this.buffer.count;
    this.buffer.count += 1;
    this.buffer.uid[slot] = this.nextUid;
    this.nextUid += 1;
    this.buffer.pickupKindIndex[slot] = kindIndex;
    this.buffer.rarityIndex[slot] = rarityIndex;
    this.buffer.x[slot] = x;
    this.buffer.z[slot] = z;
    this.amount[slot] = amount;
  }

  removeAt(slot: number): void {
    const last = this.buffer.count - 1;
    if (slot !== last) moveRow(this.columns, last, slot);
    this.buffer.count = last;
  }

  private mergeInto(
    kindIndex: number,
    rarityIndex: number,
    amount: number,
  ): void {
    const { count, pickupKindIndex, rarityIndex: rarities } = this.buffer;
    for (let slot = 0; slot < count; slot += 1) {
      if (
        pickupKindIndex[slot] === kindIndex &&
        rarities[slot] === rarityIndex
      ) {
        this.amount[slot] = this.amount[slot]! + amount;
        return;
      }
    }
  }
}
