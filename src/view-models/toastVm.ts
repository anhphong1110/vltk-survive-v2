import type { RunInventory } from "../contracts/run.ts";
import { gearTemplate } from "../data/gear/aggregate.ts";
import { rarityVm, type RarityVm } from "./gearLabels.ts";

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
  private nextId = 0;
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
      (item) => item.instanceId >= this.nextId,
    );
    this.nextId = inventory.nextGearInstanceId;
    for (const item of added) {
      const rarity = rarityVm(item.rarity);
      this.queue.push({
        id: item.instanceId,
        text: `Nhận ${rarity.tag} ${gearTemplate(item.defId).name}`,
        rarity,
      });
    }
    return added.length > 0;
  }

  dismiss(id: number): void {
    if (this.queue[0]?.id === id) this.queue.shift();
  }

  reset(owner: GearOwner): void {
    this.owner = owner;
    this.inventory = owner.inventory;
    this.nextId = owner.inventory.nextGearInstanceId;
    this.queue.length = 0;
  }
}
