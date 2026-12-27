import type { RunInventory } from "../../contracts/run.ts";
import { gearTemplate } from "../../data/gear/aggregate.ts";
import { rarityVm, type RarityVm } from "../shared/gearLabels.ts";

export const MAX_QUEUED_TOASTS = 5;

export interface GearToastVm {
  readonly id: number;
  readonly text: string;
  readonly rarity: RarityVm;
}

export interface GearOwner {
  readonly inventory: RunInventory;
}

export class GearToasts {
  private owner: GearOwner | null = null;
  private inventory: RunInventory | null = null;
  private readonly seen = new Set<number>();
  private readonly queue: GearToastVm[] = [];

  get current(): GearToastVm | null {
    return this.queue[0] ?? null;
  }

  observe(owner: GearOwner): boolean {
    if (owner !== this.owner) {
      this.reset(owner);
      return false;
    }
    const { inventory } = owner;
    if (inventory === this.inventory) return false;
    this.inventory = inventory;
    const added = inventory.gear.filter(
      (item) => !this.seen.has(item.instanceId),
    );
    for (const item of added) {
      this.seen.add(item.instanceId);
      this.queue.push({
        id: item.instanceId,
        text: `Nhận ${gearTemplate(item.defId).name}`,
        rarity: rarityVm(item.rarity),
      });
    }
    const overflow = this.queue.length - MAX_QUEUED_TOASTS;
    if (overflow > 0) this.queue.splice(1, overflow);
    return added.length > 0;
  }

  dismiss(id: number): void {
    if (this.queue[0]?.id === id) this.queue.shift();
  }

  reset(owner: GearOwner): void {
    this.owner = owner;
    this.inventory = owner.inventory;
    this.seen.clear();
    for (const item of owner.inventory.gear) this.seen.add(item.instanceId);
    this.queue.length = 0;
  }
}
