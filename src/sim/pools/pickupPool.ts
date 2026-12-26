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
      buffer.x,
      buffer.z,
      this.amount,
    ];
  }

  get count(): number {
    return this.buffer.count;
  }

  drop(kindIndex: number, x: number, z: number, amount: number): void {
    if (this.buffer.count >= this.buffer.capacity) {
      this.mergeInto(kindIndex, amount);
      return;
    }
    const slot = this.buffer.count;
    this.buffer.count += 1;
    this.buffer.uid[slot] = this.nextUid;
    this.nextUid += 1;
    this.buffer.pickupKindIndex[slot] = kindIndex;
    this.buffer.x[slot] = x;
    this.buffer.z[slot] = z;
    this.amount[slot] = amount;
  }

  removeAt(slot: number): void {
    const last = this.buffer.count - 1;
    if (slot !== last) moveRow(this.columns, last, slot);
    this.buffer.count = last;
  }

  private mergeInto(kindIndex: number, amount: number): void {
    for (let slot = 0; slot < this.buffer.count; slot += 1) {
      if (this.buffer.pickupKindIndex[slot] === kindIndex) {
        this.amount[slot] = this.amount[slot]! + amount;
        return;
      }
    }
  }
}
